/** JSON values shared by assistant persistence, Remote and browser projection. */
import type { AssistantNote } from './assistant-runtime.ts'
import type { MeetingId } from './types.ts'

/** DSH's model ID and display name for the built-in Instant default. */
export const INSTANT_FLASH_MODEL = 'deepseek-flash'
export const INSTANT_FLASH_LABEL = 'DeepSeek-V4.1-Flash'

/** Independent model choice for meeting assistance; never changes the Chat model. */
export interface AssistantModelSelection {
  readonly provider: string
  readonly model: string
  readonly reasoningEffort?: string
}

/** Private answer keyed independently from speech. */
export interface AssistantAnswer {
  readonly meetingId: MeetingId
  readonly sourceTurnIds: readonly string[]
  readonly id: string
  readonly createdAt: number
  readonly question: string
  readonly text: string
  readonly status: 'pending' | 'complete' | 'stale' | 'failed'
  readonly noteVersion: number
}

/** One Session's background and private outputs. */
export interface AssistantSnapshot {
  readonly note: AssistantNote
  readonly mode: 'observe' | 'instant'
  readonly answers: readonly AssistantAnswer[]
  readonly error: string | null
  readonly noteUpdating?: boolean
  /** Explicit Session override; null or absent uses the assistance default. */
  readonly model?: AssistantModelSelection | null
  /** Current default resolved by the Host; not a Session override. */
  readonly defaultModel?: AssistantModelSelection
  /** Sources already prepared by Chat, available even without a saved Note. */
  readonly contextSources?: number
  /** Session-wide communication preferences, independent from model selection. */
  readonly replyPreferences?: AssistantReplyPreferences
}

declare module '@deepseek-ai/dsh-session/types' {
  interface SessionEventMap {
    /** Committed shared background, independent from original chat and speech. */
    'meeting-assistant/note': AssistantNote
    /** Explicit auxiliary model override; null restores the configured assistance default. */
    'meeting-assistant/model': { selection: AssistantModelSelection | null }
    /** Frozen/unfrozen background selection; recording continues independently. */
    'meeting-assistant/mode': { mode: 'observe' | 'instant'; noteVersion: number }
    /** Settled private advice; never interpreted as spoken meeting content. */
    'meeting-assistant/answer': AssistantAnswer
    /** Exact auxiliary request input, excluding credentials. */
    'meeting-assistant/request': { operation: 'note' | 'track' | 'answer'; provider: string; model: string; system: string; input: string; maxTokens: number; reasoningEffort?: string }
  }
}

/** Internal persisted fold adds only source text derived from the original events. */
export interface AssistantProjectionState extends AssistantSnapshot {
  readonly sourceText: string
  readonly sourceSeq: number
  readonly chatText?: string
  readonly evidence?: readonly AssistantEvidence[]
  readonly pendingTools?: Readonly<Record<string, { name: string; args: Record<string, unknown> }>>
}

/** Cached material from successful Chat tools; never populated by private advice. */
export interface AssistantEvidence { readonly seq: number; readonly source: string; readonly text: string }

export interface AssistantReplyPreferences {
  readonly maxSentences: number
  readonly maxWords: number
  readonly simpleLanguage: boolean
  readonly tone: 'business' | 'technical'
  readonly language: 'caller' | 'English' | 'Chinese'
}

declare module '@deepseek-ai/dsh-session-projection/types' {
  interface SessionProjectionStateMap { meetingAssistant: AssistantProjectionState }
}
