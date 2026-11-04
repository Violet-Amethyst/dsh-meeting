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
