/** Shared read-only access to meeting facts; this layer owns no transcript state. */
import { canMergeSpeechTurn, DEFAULT_SPEECH_MERGE_GAP_MS, joinSpeechText } from '../../../meeting-controller/src/speech-turns.ts'
import type { MeetingSnapshot, MeetingTranscriptSegment, TranscriptGroup } from './meeting-contract.ts'
import type { AssistantRecords, AssistantTimelineItem, MeetingTurnItem } from './assist-contract.ts'

const displayBounds = { mergeGapMs: DEFAULT_SPEECH_MERGE_GAP_MS, maxTurnMs: 60_000, maxTurnChars: 1600 }

function startGroup(segment: MeetingTranscriptSegment): TranscriptGroup {
  return { segments: [segment], endMs: segment.endMs, text: segment.text }
}

function extendGroup(group: TranscriptGroup, segment: MeetingTranscriptSegment): TranscriptGroup | undefined {
  const first = group.segments[0]
  if (!canMergeSpeechTurn({ ...first, endMs: group.endMs, text: group.text }, segment, displayBounds)) return undefined
  return {
    segments: [...group.segments, segment],
    endMs: Math.max(group.endMs, segment.endMs),
    text: joinSpeechText(group.text, segment.text),
  }
}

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
 * @returns display references before grouping and interleaving.
 */
function meetingTurnItems(snapshot: MeetingSnapshot): MeetingTurnItem[] {
  return snapshot.meetings.flatMap(meeting => orderedMeetingSegments(meeting.segments).map(segment => ({
    kind: 'human' as const, id: `${meeting.meetingId}:${segment.seq}` as const,
    meetingId: meeting.meetingId, createdAt: meeting.startedAt + segment.startMs, group: startGroup(segment),
  }))).sort((left, right) => left.createdAt - right.createdAt || left.group.segments[0].seq - right.group.segments[0].seq)
}

/**
 * Interleave human references with separate private records without mutating either input.
 * @param snapshot - current meeting projection.
 * @param records - assistant-only output.
 * @returns one chronological timeline; equal-time human items precede private output.
 */
export function assistTimeline(snapshot: MeetingSnapshot, records: AssistantRecords): AssistantTimelineItem[] {
  const meetingIds = new Set(snapshot.meetings.map(meeting => meeting.meetingId))
  const ordered = [...meetingTurnItems(snapshot), ...records.filter(record => meetingIds.has(record.meetingId))]
    .sort((left, right) => left.createdAt - right.createdAt)
  const timeline: AssistantTimelineItem[] = []
  for (const item of ordered) {
    const prior = timeline.at(-1)
    if (item.kind === 'human' && prior?.kind === 'human' && prior.meetingId === item.meetingId) {
      const group = extendGroup(prior.group, item.group.segments[0])
      if (group) {
        timeline[timeline.length - 1] = { ...prior, group }
        continue
      }
    }
    timeline.push(item)
  }
  return timeline
}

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
  const groups: TranscriptGroup[] = []
  for (const segment of orderedMeetingSegments(segments)) {
    const prior = groups.at(-1)
    const extended = prior && extendGroup(prior, segment)
    if (extended) groups[groups.length - 1] = extended
    else groups.push(startGroup(segment))
  }
  return groups.map(({ segments, endMs, text }) => {
    const first = segments[0]
    return { key: String(first.seq), speaker: first.speaker, startMs: first.startMs, endMs, text, parts: segments.map(transcriptPart) }
  })
}

function transcriptPart(segment: MeetingTranscriptSegment): TranscriptPart {
  return { key: String(segment.seq), startMs: segment.startMs, endMs: segment.endMs, text: segment.text }
}

/**
 * @param segments - one meeting's segments in log order.
 * @returns every playable sentence of the meeting, ordered by start time.
 */
export function playbackTimeline(segments: readonly MeetingTranscriptSegment[]): TranscriptPart[] {
  return orderedMeetingSegments(segments).map(transcriptPart)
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
