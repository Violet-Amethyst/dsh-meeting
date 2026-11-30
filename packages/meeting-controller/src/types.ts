/**
 * Meeting identities, live-stream frames, and the Session events a meeting
 * records. Types only — no runtime code.
 *
 * @module @deepseek-ai/dsh-api-meeting-controller/types
 */
import type { Branded } from '@deepseek-ai/dsh-brand'
export type { AssistantSnapshot, AssistantAnswer, AssistantModelSelection } from './assistant-data.ts'
import type {} from '@deepseek-ai/dsh-typert-protocol'
import type {} from '@deepseek-ai/dsh-session/types'
import type {} from '@deepseek-ai/dsh-session-projection/types'

declare module '@deepseek-ai/dsh-typert-protocol' {
  interface RemoteErrorDetailsMap {
    /** The Session already records a meeting; stop it before starting another. */
    'meeting/active': { readonly meetingId: MeetingId }
    /** No recording meeting carries this identity in this Session. */
    'meeting/unavailable': Record<string, never>
    /** The chosen provider refused to open: missing key, connection, or protocol failure. */
    'meeting/provider-failed': { readonly provider: string; readonly source: MeetingSource }
    /**
     * The request needs mic-channel speaker verification (`headphonesDetected: false`) but this
     * deployment has no voiceprint seam mounted, no provider registered on it, or no enrolled voice.
     */
    'meeting/voice-not-enrolled': Record<string, never>
  }
}

/** One re-transcribed segment of a finished recording; the speaker is `S<n>` in order of first appearance. */
export interface MeetingRefinedSegment {
  readonly speaker: string
  readonly text: string
  readonly startMs: number
  readonly endMs: number
}

/** One meeting recording inside one Session. */
export type MeetingId = Branded<'MeetingId'>

/** Which capture channel a frame or segment came from. */
export type MeetingSource = 'mic' | 'others'

/** Which channels a meeting transcribes; each enabled channel is one provider stream. */
export interface MeetingSources {
  /** Microphone audio; only successful enrolled-voice verification may identify the user. */
  readonly mic: boolean
  /** Everyone else, from a shared tab/screen or an input device; diarized as `S1`, `S2`, …. */
  readonly others: boolean
}

/** Reference languages supported by the meeting enrollment UI. */
export type VoiceprintLanguage = 'zh' | 'en'
export type VoiceprintSample = VoiceprintLanguage | 'legacy'
/** Presence only; samples and their embeddings stay on the Host. */
export type VoiceprintStatus = Readonly<Record<VoiceprintSample, boolean>>

/** What the browser sends to enroll (or re-enroll) the harness user's voice for mic-channel verification. */
export interface EnrollVoiceRequest {
  /** Registered voiceprint provider id (for example `camplusplus`) to enroll with. */
  readonly providerId: string
  /** Reference clip, mono 16 kHz signed 16-bit little-endian PCM, base64-encoded. */
  readonly clip: string
  /** A language-specific reference. Older callers can still save a shared sample. */
  readonly language?: VoiceprintLanguage
}

/** What the browser asks when it starts a meeting. */
export interface MeetingStartRequest {
  /** Registered ASR provider id. */
  readonly provider: string
  /** A language offered by the provider, or `auto`; omission selects the deployment default. */
  readonly language?: string
  readonly sources: MeetingSources
  /** Legacy capture hint; headphones never establish speaker identity. */
  readonly headphonesDetected?: boolean
  /** Provider for automatic re-transcription. Omit to use the deployment default, or pass null to skip it. */
  readonly refineProvider?: string | null
}

/** One term from the shared meeting vocabulary. */
export interface MeetingVocabularyTerm {
  readonly term: string
  readonly heardAs: readonly string[]
  /** `confirmed` terms can guide speech recognition; `candidate` terms guide text correction. */
  readonly status: 'candidate' | 'confirmed'
  /** `user` terms were added or confirmed in the dictionary. */
  readonly source: 'auto' | 'user'
  /** Meetings the term was learned in. */
  readonly meetings: number
  readonly updatedAt: string
}

/** Add, edit or confirm one vocabulary term. */
export interface MeetingVocabularySaveRequest {
  readonly term: string
  readonly heardAs?: readonly string[]
  readonly status: 'candidate' | 'confirmed'
}

/** Re-transcribe one stopped meeting, optionally with a chosen whole-file provider. */
export interface MeetingRefineRequest {
  readonly meetingId: string
  /** Provider id to try first; an id that cannot transcribe files falls back to the deployment order. */
  readonly provider?: string
}

/** Recording lifecycle; `stopped` meetings stay listed until the Session owner is disposed. */
export type MeetingPhase = 'recording' | 'stopping' | 'stopped'

/** Host-owned meeting state served to followers. */
export interface MeetingInfo {
  readonly id: MeetingId
  readonly provider: string
  readonly providerLabel: string
  readonly language?: string
  readonly sources: MeetingSources
  readonly phase: MeetingPhase
  /** Epoch milliseconds of `meeting/start`. */
  readonly startedAt: number
  /** Final segments recorded so far. */
  readonly segments: number
  /** Why a stopped meeting ended. */
  readonly stopReason?: 'user' | 'error' | 'session-closed'
  /** Provider or transport failure that ended the meeting. */
  readonly error?: string
}

/** Provisional text for one channel, replaced by every later partial until a final segment lands. */
export interface MeetingPartial {
  readonly source: MeetingSource
  readonly speaker: string
  readonly text: string
}

/** One saved recording of a Session: its mixed WAV, ready to download. */
export interface MeetingRecordingInfo {
  readonly meetingId: MeetingId
  /** The recording's `meeting/start` time, epoch milliseconds. */
  readonly startedAt: number
  /** Audio length derived from the WAV size. */
  readonly durationMs: number
  /** WAV file size, header included. */
  readonly bytes: number
}

/** Providers and defaults the browser offers when starting a meeting. */
export interface MeetingEnvironment {
  /** Registered providers; `fileLabel` marks the ones that can re-transcribe a finished recording. */
  readonly providers: readonly {
    readonly id: string
    readonly label: string
    readonly fileLabel?: string
    readonly credentialRef: string
    readonly languages?: readonly string[]
    readonly fileLanguages?: readonly string[]
  }[]
  readonly defaultProvider: string
  /** Re-transcription provider used when the browser names none; absent when no mounted provider transcribes files. */
  readonly refineProvider?: string
  readonly defaultLanguage?: string
  /** Registered voiceprint provider id to enroll with; absent when no voiceprint provider is mounted. */
  readonly voiceprintProviderId?: string
}

/** Every follower begins with the current meeting, then receives partials and state changes. */
export type MeetingFrame =
  | { readonly type: 'snapshot'; readonly sequence: number; readonly info: MeetingInfo | null; readonly partials: readonly MeetingPartial[] }
  | { readonly type: 'partial'; readonly sequence: number; readonly partial: MeetingPartial }
  | { readonly type: 'state'; readonly sequence: number; readonly info: MeetingInfo }

export type MeetingSummary =
  | { readonly status: 'pending' }
  | { readonly status: 'complete'; readonly text: string }
  | { readonly status: 'failed'; readonly error: string; readonly interrupted?: true }

/** One meeting folded from the Session log. */
export interface MeetingRecord {
  readonly meetingId: MeetingId
  readonly provider: string
  readonly providerLabel: string
  readonly language?: string
  readonly startedAt: number
  /** Channels the meeting recorded; absent for meetings logged before this field existed. */
  readonly sources?: MeetingSources
  readonly stoppedAt?: number
  readonly stopReason?: 'user' | 'error' | 'session-closed'
  /** End of the latest refined window of a recording still in progress; live segments that start earlier are superseded. */
  readonly refinedUntilMs?: number
  /** Label of the provider whose whole-recording transcript replaced the live segments; absent until a refinement completes. */
  readonly refinedBy?: string
  readonly summary?: MeetingSummary
  readonly segments: readonly { readonly speaker: string; readonly text: string; readonly startMs: number; readonly endMs: number }[]
}

/** Host fold of every `meeting/*` event: the transcript the model reads. */
export interface MeetingProjectionState {
  readonly meetings: readonly MeetingRecord[]
}

/** Client-visible summary of the fold. */
export interface MeetingProjection {
  /** The meeting whose `meeting/start` has no `meeting/stop` yet. */
  readonly active: { readonly meetingId: MeetingId; readonly provider: string; readonly startedAt: number } | null
  readonly meetingCount: number
  readonly segmentCount: number
}

declare module '@deepseek-ai/dsh-session/types' {
  interface SessionEventMap {
    'meeting/summary': { meetingId: MeetingId; summary: MeetingSummary }
    'meeting/deleted': { meetingId: MeetingId }
    /** A meeting recording began in this Session with the provider, language, and channels the user chose; `time` is when it began. */
    'meeting/start': {
      meetingId: MeetingId
      provider: string
      providerLabel: string
      language?: string
      sources: MeetingSources
    }
    /**
     * One finalized transcript segment; the times are milliseconds since that channel's audio
     * began. `speaker` is `S<n>` for a diarized voice on the "others" channel; on the microphone
     * channel it is `me` (trusted outright, or verified as the enrolled voice) or `other`
     * (verification found a different voice — see `MeetingStartRequest.headphonesDetected`).
     * Replaying the segments of one meeting in log order rebuilds its transcript.
     */
    'meeting/segment': {
      meetingId: MeetingId
      source: MeetingSource
      speaker: string
      text: string
      startMs: number
      endMs: number
    }
    /** A whole-recording re-transcription of a stopped meeting began; the live segments stay in effect until `meeting/refined`. */
    'meeting/refine-start': {
      meetingId: MeetingId
      provider: string
      providerLabel: string
    }
    /**
     * A provider transcribed the recording in one request. Without `range` the segments replace all of the meeting's
     * live segments; with `range` they replace only the live segments that start inside it, and later live segments
     * that start before `range.toMs` are ignored. Either way the earlier `meeting/segment` events stay in the log.
     * `source` is the channel the recording mixes: `mic` when the microphone was recorded, otherwise `others`.
     */
    'meeting/refined': {
      meetingId: MeetingId
      provider: string
      providerLabel: string
      source: MeetingSource
      /** Milliseconds on the recording's timeline that these segments cover; absent for the whole recording. */
      range?: { fromMs: number; toMs: number }
      segments: MeetingRefinedSegment[]
    }
    /** A re-transcription failed; the live segments stay in effect. */
    'meeting/refine-failed': {
      meetingId: MeetingId
      provider: string
      providerLabel: string
      error: string
    }
    /** Terms the speech provider was asked to favour from this point of the meeting on; the complete list, not a delta. */
    'meeting/vocabulary': {
      meetingId: MeetingId
      terms: string[]
    }
    /** A correction request about to be sent to a model; `input` is the complete user message. */
    'meeting/correct-request': {
      meetingId: MeetingId
      provider: string
      model: string
      range: { fromMs: number; toMs: number }
      reasoningEffort?: string
      system: string
      input: string
      maxTokens: number
    }
    /**
     * A model corrected the transcript lines that start inside `range`; the segments replace exactly those lines and keep
     * their timing and speakers. `backfill` marks a mechanical replacement of misrecognized names in earlier lines.
     */
    'meeting/corrected': {
      meetingId: MeetingId
      provider: string
      model: string
      range: { fromMs: number; toMs: number }
      segments: MeetingRefinedSegment[]
      /** Lines whose text changed. */
      changed: number
      backfill?: boolean
    }
    /** A correction request failed; the transcript stays as it was. */
    'meeting/correct-failed': {
      meetingId: MeetingId
      provider: string
      model: string
      range: { fromMs: number; toMs: number }
      error: string
    }
    /** The meeting recording ended: why, how many segments it recorded, and the failure when a provider ended it. */
    'meeting/stop': {
      meetingId: MeetingId
      reason: 'user' | 'error' | 'session-closed'
      segments: number
      error?: string
    }
  }
}

declare module '@deepseek-ai/dsh-session-projection/types' {
  interface SessionProjectionStateMap {
    meeting: MeetingProjectionState
  }
  interface SessionProjectionMap {
    meeting: MeetingProjection
  }
}
