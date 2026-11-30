/** Types the meeting view publishes: the durable transcript snapshot and its Session hooks. */
import type { MeetingId, MeetingSource, MeetingSummary } from '../../../meeting-controller/src/types.ts'
import type { ConversationViewNode } from '@deepseek-ai/dsh-client-ui-conversation/client'

/** One final segment folded from `meeting/segment`. */
export interface MeetingTranscriptSegment {
  readonly seq: number
  readonly source: MeetingSource
  readonly speaker: string
  readonly text: string
  readonly startMs: number
  readonly endMs: number
}

/** Display grouping over the original segments of one speaker. */
export interface TranscriptGroup {
  readonly segments: readonly [MeetingTranscriptSegment, ...MeetingTranscriptSegment[]]
  readonly endMs: number
  readonly text: string
}

/** Where a stopped meeting's whole-recording re-transcription stands. */
export interface MeetingRefinement {
  readonly state: 'running' | 'done' | 'failed'
  /** Provider that runs or ran the re-transcription. */
  readonly providerLabel: string
  /** Why the latest attempt failed. */
  readonly error?: string
  /** For a meeting still recording: how far the refined windows reach on the recording's timeline. */
  readonly upToMs?: number
}

/** How far model correction has reached. */
export interface MeetingCorrection {
  readonly state: 'done' | 'failed'
  /** Timeline position the latest successful pass reached. */
  readonly upToMs?: number
  /** Why the latest attempt failed. */
  readonly error?: string
}

/** One meeting folded from `meeting/start`, its segments, and `meeting/stop`. */
export interface MeetingTranscript {
  readonly meetingId: MeetingId
  readonly provider: string
  readonly providerLabel: string
  readonly language?: string
  readonly startedAt: number
  readonly stoppedAt?: number
  readonly stopReason?: 'user' | 'error' | 'session-closed'
  readonly error?: string
  /** Live segments starting before this are superseded by a refined window. */
  readonly refinedUntilMs?: number
  /** Absent until a re-transcription begins. */
  readonly refinement?: MeetingRefinement
  /** Absent until a correction pass finishes. */
  readonly correction?: MeetingCorrection
  readonly summary?: MeetingSummary
  readonly deleted?: boolean
  readonly segments: readonly MeetingTranscriptSegment[]
}

/** Every meeting in the loaded window, oldest first. */
export interface MeetingSnapshot {
  readonly meetings: readonly MeetingTranscript[]
}

/** Target envelope the meeting Definition emits. */
export interface MeetingConversationViewNode extends ConversationViewNode {
  readonly target: 'meeting'
  readonly data: MeetingTranscript
}

declare module '@deepseek-ai/dsh-client-ui-conversation/client' {
  interface ConversationViewSnapshotMap {
    /** Durable transcripts consumed by the meeting view. */
    meeting: MeetingSnapshot
  }
}
