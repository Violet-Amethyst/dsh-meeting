/** Presentation records for private assistance; none are meeting transcript events. */
import type { MeetingId } from '@deepseek-ai/dsh-api-meeting-controller/types'
import type { MeetingTranscriptSegment } from './meeting-contract.ts'

/** Observation updates background; instant mode tracks questions against frozen background. */
export type AssistMode = 'instant' | 'observe'

/** A stable reference to the first final segment of a spoken turn. */
export type MeetingTurnId = `${MeetingId}:${number}`

/** A borrowed human segment in the shared timeline, never a second transcript store. */
export interface MeetingTurnItem {
  readonly kind: 'human'
  readonly id: MeetingTurnId
  readonly meetingId: MeetingId
  readonly createdAt: number
  readonly segment: MeetingTranscriptSegment
}

/** Private assistant output, stored separately from spoken meeting facts. */
interface AssistantRecord {
  readonly id: string
  readonly meetingId: MeetingId
  readonly createdAt: number
  readonly text: string
  readonly sourceTurnIds: readonly string[]
  readonly mode: AssistMode
  readonly status: 'pending' | 'complete' | 'failed' | 'cancelled' | 'stale'
}

/** A private response suggestion, not something the user has actually said. */
export interface AssistantSuggestionItem extends AssistantRecord { readonly kind: 'suggestion' }
/** A private synthesis of the discussion. */
export interface AssistantObservationItem extends AssistantRecord { readonly kind: 'observation' }
/** One ordered mixed timeline; human items retain their authoritative segment reference. */
export type AssistantTimelineItem = MeetingTurnItem | AssistantSuggestionItem | AssistantObservationItem

/** Private assistant records supplied by the Host or a test fixture. */
export type AssistantRecords = readonly (AssistantSuggestionItem | AssistantObservationItem)[]
