/** Shared read-only access to meeting facts; this layer owns no transcript state. */
import type { MeetingSnapshot, MeetingTranscriptSegment } from './meeting-contract.ts'
import type { AssistantRecords, AssistantTimelineItem, MeetingTurnItem } from './assist-contract.ts'

/**
 * Sort borrowed facts without mutating the transcript.
 * @param segments - borrowed final segments.
 * @returns stable chronological references for both views.
 */
export function orderedMeetingSegments(segments: readonly MeetingTranscriptSegment[]): MeetingTranscriptSegment[] {
  return [...segments].sort((left, right) => left.startMs - right.startMs || left.seq - right.seq)
}

/**
 * Borrow final segments for display in timestamp order, across recorded meetings.
 * @param snapshot - the same authoritative projection read by MeetingView.
 * @returns display references, not copied segment records or assembled conversational turns.
 */
export function meetingTurnItems(snapshot: MeetingSnapshot): MeetingTurnItem[] {
  return snapshot.meetings.flatMap(meeting => orderedMeetingSegments(meeting.segments).map(segment => ({
    kind: 'human' as const, id: `${meeting.meetingId}:${segment.seq}` as const,
    meetingId: meeting.meetingId, createdAt: meeting.startedAt + segment.startMs, segment,
  }))).sort((left, right) => left.createdAt - right.createdAt || left.segment.seq - right.segment.seq)
}

/**
 * Interleave human references with separate private records without mutating either input.
 * @param snapshot - current meeting projection.
 * @param records - assistant-only output.
 * @returns one chronological timeline; equal-time human items precede private output.
 */
export function assistTimeline(snapshot: MeetingSnapshot, records: AssistantRecords): AssistantTimelineItem[] {
  const meetingIds = new Set(snapshot.meetings.map(meeting => meeting.meetingId))
  return [...meetingTurnItems(snapshot), ...records.filter(record => meetingIds.has(record.meetingId))]
    .sort((left, right) => left.createdAt - right.createdAt)
}

/** Consecutive segments of one speaker separated by at most this gap render as one row. */
const MERGE_GAP_MS = 2_000

/** One provider segment inside a row: the unit a listener plays and checks. */
export interface TranscriptPart {
  readonly key: string
  readonly startMs: number
  readonly endMs: number
  readonly text: string
}

/** One rendered row: consecutive same-speaker segments joined. */
export interface TranscriptRow {
  readonly key: string
  readonly speaker: string
  readonly startMs: number
  readonly endMs: number
  readonly text: string
  readonly parts: readonly TranscriptPart[]
}

/**
 * Merge segments into rows.
 * @param segments - one meeting's segments in log order; rows come out ordered by channel offset.
 * @returns rows, merging runs of one speaker whose segments follow each other closely.
 */
export function transcriptRows(segments: readonly MeetingTranscriptSegment[]): TranscriptRow[] {
  const rows: TranscriptRow[] = []
  let source: string | undefined
  for (const segment of orderedMeetingSegments(segments)) {
    const part = { key: String(segment.seq), startMs: segment.startMs, endMs: segment.endMs, text: segment.text }
    const last = rows.at(-1)
    if (last !== undefined && last.speaker === segment.speaker && source === segment.source && segment.startMs - last.endMs <= MERGE_GAP_MS) {
      rows[rows.length - 1] = { ...last, endMs: Math.max(last.endMs, segment.endMs), text: `${last.text} ${segment.text}`, parts: [...last.parts, part] }
      continue
    }
    rows.push({ key: part.key, speaker: segment.speaker, startMs: segment.startMs, endMs: segment.endMs, text: segment.text, parts: [part] })
    source = segment.source
  }
  return rows
}

/**
 * @param segments - one meeting's segments in log order.
 * @returns every playable sentence of the meeting, ordered by start time.
 */
export function playbackTimeline(segments: readonly MeetingTranscriptSegment[]): TranscriptPart[] {
  return orderedMeetingSegments(segments).map(segment => ({ key: String(segment.seq), startMs: segment.startMs, endMs: segment.endMs, text: segment.text })).sort((a, b) => a.startMs - b.startMs)
}

/**
 * @param timeline - sentences ordered by start time.
 * @param ms - playback position on the recording's timeline.
 * @returns the index of the last sentence begun by that position, or `-1` before the first sentence.
 */
export function sentenceIndexAt(timeline: readonly TranscriptPart[], ms: number): number {
  let low = 0
  let high = timeline.length
  while (low < high) {
    const middle = (low + high) >>> 1
    if ((timeline[middle] as TranscriptPart).startMs <= ms) low = middle + 1
    else high = middle
  }
  return low - 1
}
