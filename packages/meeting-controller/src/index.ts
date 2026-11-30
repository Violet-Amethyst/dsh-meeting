/**
 * Session-owned meeting recordings: browser audio in, provider transcripts out,
 * every final segment appended to the Session log.
 *
 * @module @deepseek-ai/dsh-api-meeting-controller
 */
import { createReadStream } from 'node:fs'
import { mkdir, rename, rm, stat } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { Readable } from 'node:stream'
import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { RemoteStreamFollower } from '../../../support/stream-follower.ts'
import type { AsrFileRequest, AsrOpenRequest, AsrProvider, AsrProviderId, AsrSegment, AsrStream } from '@deepseek-ai/dsh-asr'
import type {} from '@deepseek-ai/dsh-asr'
import { AUTOMATIC_SPEECH_LANGUAGE, BASIC_SPEECH_LANGUAGES, chooseSpeechLanguage, isSpeechLanguage } from '../../asr/asr/src/languages.ts'
import type { SessionId } from '@deepseek-ai/dsh-session'
import type {} from '@deepseek-ai/dsh-session-projection'
import type {} from '@deepseek-ai/dsh-system-prompt'
import type {} from '@deepseek-ai/dsh-client-connection'
import type {} from '@deepseek-ai/dsh-host-webserver'
import type {} from '@deepseek-ai/dsh-voiceprint'
import type {} from '@deepseek-ai/dsh-storage-domain'
import type { VoiceprintProviderId } from '@deepseek-ai/dsh-voiceprint'
import { VOICEPRINT_SAMPLE_KEYS, voiceprintDomainSpec } from '@deepseek-ai/dsh-voiceprint'
import type { Domain } from '@deepseek-ai/dsh-storage-domain'
import { Remote, RemoteError, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import { resolveDshHome } from '@deepseek-ai/dsh-home-paths'
import { randomUUID } from '@deepseek-ai/dsh-util-crypto'
import { AudioUplink, MEETING_AUDIO_PATH, type AudioSink, type AudioUplinkAddress } from './audio-uplink.ts'
import { meetingProjection, renderTranscript } from './projection.ts'
import { AssistantHost, type AssistantHostPolicy } from './assistant-host.ts'
import { DEFAULT_SPEECH_MERGE_GAP_MS } from './speech-turns.ts'
import { MicVerification, type MicVoiceProfiles } from './mic-verification.ts'
import { VocabularyStore, correctStretch, newCorrectionState, splitStretch, type CorrectionPolicy, type CorrectionState } from './correction-runner.ts'
import type { CorrectionSegment } from './correction.ts'
import { summarizeMeeting } from './meeting-summary.ts'
import { MeetingTrash } from './meeting-trash.ts'
import { MeetingUsage, installMeetingUsage } from './usage.ts'
import type { MeetingUsageReport } from './usage-types.ts'
import { BYTES_PER_MS, MeetingRecorder, RecordingStore, WAV_HEADER_BYTES, extractWindow, isSafeSegment, mixRecording, parseByteRange } from './recorder.ts'
import type { AssistantModelSelection, AssistantSnapshot } from './assistant-data.ts'
import type {
  EnrollVoiceRequest, MeetingEnvironment, MeetingFrame, MeetingId, MeetingInfo, MeetingPartial, MeetingRecordingInfo, MeetingSource,
  MeetingRefineRequest, MeetingSources, MeetingStartRequest, MeetingSummary, MeetingVocabularySaveRequest, MeetingVocabularyTerm, VoiceprintStatus,
} from './types.ts'

export type * from './types.ts'
export { MEETING_AUDIO_PATH, parseAudioAddress } from './audio-uplink.ts'
export { formatOffset, meetingProjection, renderTranscript } from './projection.ts'

/** Download route of one saved recording: `GET|HEAD` with `sessionId` and `meetingId` query parameters. */
export const MEETING_RECORDING_PATH = '/api/meeting.recording'

declare module '@deepseek-ai/cordis' {
  interface Context {
    /** Meeting recordings owned by Sessions. */
    meetingController: MeetingController
  }
}

/** Deployment defaults and bounds. */
export interface Config {
  /** Optional assistant deployment policy; absent direct constructions keep the recording-only service. */
  readonly assistant?: AssistantHostPolicy
  /** Provider preselected in the browser; must be a registered ASR provider id when a meeting starts. */
  readonly defaultProvider: string
  /** Language preselected in the browser and used when a request names none; `en` or `zh`, default `en`. */
  readonly defaultLanguage?: string | undefined
  /** Largest binary audio frame accepted on the uplink. */
  readonly maxFrameBytes: number
  /** Maximum queued UTF-8 frame bytes per follower before disconnection. */
  readonly maxBufferedBytes: number
  /** Character budget of the transcript rendered into each model request; older lines are dropped first. */
  readonly contextMaxChars: number
  /**
   * Trailing mic audio kept in memory while a meeting verifies mic segments against the enrolled
   * voice (see `MeetingStartRequest.headphonesDetected`); a segment whose provider finalizes later
   * than this window is treated as unverifiable. Meetings that trust the mic channel outright keep
   * no buffer at all, regardless of this value.
   */
  readonly micVerificationRetentionMs: number
  /** Directory holding every meeting directory and saved recording; defaults to `meetings` under the harness home. */
  readonly meetingsRoot?: string | undefined
  /** Root of the JSONL Session store, which deleted meetings' logs move out of; defaults to `sessions` under the harness home. */
  readonly sessionsRoot?: string | undefined
  /** Days a deleted meeting stays on disk before removal. */
  readonly trashRetentionDays: number
  /** Whether recordings are saved as WAV files; transcription is unaffected. */
  readonly recordAudio: boolean
  /** Whether stopping a meeting re-transcribes its saved recording in one request and replaces the live transcript. */
  readonly autoRefine: boolean
  /**
   * Milliseconds between whole-window re-transcriptions while a meeting records; each sends the audio since the
   * previous window to the refine provider and replaces that stretch of the live transcript. `0` turns it off.
   */
  readonly liveRefineIntervalMs: number
  /** Newest audio a window leaves to the live stream, so a window never overlaps text still being finalized. */
  readonly liveRefineTailMs: number
  /** Audio before a window's start that is sent for context and then discarded, so a word on the boundary is not cut. */
  readonly liveRefineOverlapMs: number
  /** Provider that re-transcribes finished recordings; absent uses the meeting's own provider, then any provider that supports whole files. */
  readonly refineProvider?: string | undefined
  /**
   * Model correction of the transcript: while a meeting records, every `intervalMs` the stretch the windows have
   * re-transcribed is reconciled with the live stream; at stop the rest is corrected once instead of re-transcribing the
   * whole recording. A manual whole-recording re-transcription is followed by one correction of the whole meeting.
   */
  readonly correction: CorrectionPolicy
}

/**
 * Name each speaker of a refined window by the live label it overlaps most; a voice with no overlap takes the next unused `S<n>`.
 * @param refined - the window's segments on the recording's timeline, labelled by the provider.
 * @param live - the live segments of the meeting.
 * @param fromMs - window start.
 * @param toMs - window end.
 * @returns provider label to meeting label.
 */
export function windowSpeakers(
  refined: readonly { speaker?: string | undefined; startMs: number; endMs: number }[],
  live: readonly { speaker: string; startMs: number; endMs: number }[],
  fromMs: number,
  toMs: number,
): Map<string, string> {
  const overlap = new Map<string, Map<string, number>>()
  for (const segment of refined) {
    const key = segment.speaker ?? ''
    const votes = overlap.get(key) ?? new Map<string, number>()
    for (const other of live) {
      if (other.startMs < fromMs || other.startMs >= toMs) continue
      const shared = Math.min(segment.endMs, other.endMs) - Math.max(segment.startMs, other.startMs)
      if (shared > 0) votes.set(other.speaker, (votes.get(other.speaker) ?? 0) + shared)
    }
    overlap.set(key, votes)
  }
  const used = new Set<string>()
  const result = new Map<string, string>()
  const ranked = [...overlap].flatMap(([key, votes]) => [...votes].map(([label, shared]) => ({ key, label, shared }))).sort((left, right) => right.shared - left.shared)
  for (const { key, label } of ranked) {
    if (result.has(key) || used.has(label)) continue
    result.set(key, label)
    used.add(label)
  }
  let next = Math.max(0, ...[...live.map(segment => segment.speaker), ...used].map(label => /^S(\d+)$/u.exec(label)?.[1]).map(value => value === undefined ? 0 : Number(value)))
  for (const key of overlap.keys()) {
    if (result.has(key)) continue
    next += 1
    result.set(key, `S${String(next)}`)
  }
  return result
}

/** Language used when a request names none. */
const FALLBACK_LANGUAGE = 'en'

function languageHint(language: string | undefined): { language?: string } {
  return language === undefined || language === AUTOMATIC_SPEECH_LANGUAGE ? {} : { language }
}

interface Channel {
  readonly source: MeetingSource
  readonly stream: AsrStream
  readonly pump: Promise<void>
}

interface LiveMeeting {
  info: MeetingInfo
  readonly abort: AbortController
  readonly channels: Channel[]
  readonly speakers: Map<string, string>
  readonly partials: Map<MeetingSource, MeetingPartial>
  /** Present only while this meeting must verify mic segments instead of trusting the channel outright. */
  readonly micVerification?: MicVerification
  /** Present only while this recording's audio is being saved. */
  readonly recorder?: MeetingRecorder
  /** Timeline position up to which refined windows have replaced the live transcript. */
  refinedUntilMs: number
  /** Browser-chosen re-transcription provider for this meeting's windows and its automatic refine at stop. */
  readonly refineProvider?: string | null
  /** Final segments as the live stream delivered them, the alternative a correction pass compares against. */
  readonly liveSegments: CorrectionSegment[]
  /** Correction progress carried between passes. */
  readonly correction: CorrectionState
  /** Terms the speech provider currently favours. */
  vocabulary: readonly string[]
  /** Periodic correction; present only while correction is enabled and the meeting records. */
  correctionTimer?: ReturnType<typeof setInterval>
  /** Periodic window re-transcription; present only while the meeting records audio. */
  windowTimer?: ReturnType<typeof setInterval>
  /** The window being re-transcribed now; one at a time. */
  windowJob?: Promise<void>
  stopping?: Promise<MeetingInfo>
  failure?: string
}

interface OwnedSession {
  readonly agent: Agent
  readonly followers: Set<RemoteStreamFollower<MeetingFrame>>
  meeting?: LiveMeeting
  sequence: number
  cleanup?: Promise<void>
  /** Settles when the running whole-recording re-transcription finishes; one runs at a time. */
  refining?: Promise<void>
  summaries?: Map<MeetingId, Promise<void>>
  deletingRecordings?: Set<MeetingId>
  starting?: { readonly abort: AbortController; readonly done: Promise<void> } | undefined
}

/** Assistant reasoning effort: a provider effort id, or `inherit` for the selected model's effort. */
const assistantEffort = z.union(['inherit', 'off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'])

/** Typed Remote control of Session meeting recordings and their live transcript stream. */
export class MeetingController extends TypertRemoteService {
  static inject = ['asr', 'sessionProjections', 'typert']
  static Config: z<Config> = z.object({
    assistant: z.object({
      mergeGapMs: z.number().min(0).default(DEFAULT_SPEECH_MERGE_GAP_MS), maxTurnMs: z.number().min(1).default(30000),
      maxTurnChars: z.number().min(1).default(6000), recentTurns: z.number().step(1).min(1).default(12),
      observeIntervalMs: z.number().min(1000).default(300000), trackDelayMs: z.number().min(0).default(500),
      maxAnswerChars: z.number().min(1).default(20000), requestTimeoutMs: z.number().min(1).default(30000),
      maxInputChars: z.number().min(1).default(100000), maxOutputTokens: z.number().min(1).default(1800),
      maxOutputChars: z.number().min(1).default(20000), maxSourceChars: z.number().min(1).default(40000),
      maxTechnicalOutputTokens: z.number().min(1).default(4000),
      trackReasoningEffort: assistantEffort.default('off'), escalationReasoningEffort: assistantEffort.default('high'),
      answerReasoningEffort: assistantEffort.default('off'),
      maxAnswers: z.number().step(1).min(1).default(100), maxBufferedBytes: z.number().min(1024).default(2000000),
    }).default({
      mergeGapMs: DEFAULT_SPEECH_MERGE_GAP_MS, maxTurnMs: 30000, maxTurnChars: 6000, recentTurns: 12,
      observeIntervalMs: 300000, trackDelayMs: 500, maxAnswerChars: 20000, requestTimeoutMs: 30000,
      maxInputChars: 100000, maxOutputTokens: 1800, maxOutputChars: 20000, maxTechnicalOutputTokens: 4000,
      trackReasoningEffort: 'off', escalationReasoningEffort: 'high', answerReasoningEffort: 'off',
      maxSourceChars: 40000, maxAnswers: 100, maxBufferedBytes: 2000000,
    }),
    defaultProvider: z.string().required(),
    defaultLanguage: z.union([z.string(), z.const(undefined)]),
    maxFrameBytes: z.number().step(1).min(1).default(64 * 1024),
    maxBufferedBytes: z.number().step(1).min(1024).default(1024 * 1024),
    contextMaxChars: z.number().step(1).min(1).default(20_000),
    micVerificationRetentionMs: z.number().step(1).min(1000).default(30_000),
    meetingsRoot: z.union([z.string(), z.const(undefined)]),
    sessionsRoot: z.union([z.string(), z.const(undefined)]),
    trashRetentionDays: z.number().min(0).default(30),
    recordAudio: z.boolean().default(true),
    autoRefine: z.boolean().default(true),
    liveRefineIntervalMs: z.number().step(1).min(0).default(120_000),
    liveRefineTailMs: z.number().step(1).min(0).default(15_000),
    liveRefineOverlapMs: z.number().step(1).min(0).default(5_000),
    refineProvider: z.union([z.string(), z.const(undefined)]),
    correction: z.object({
      enabled: z.boolean().default(true),
      intervalMs: z.number().step(1).min(60_000).default(600_000),
      minSpanMs: z.number().step(1).min(0).default(60_000),
      maxSpanMs: z.number().step(1).min(60_000).default(600_000),
      provider: z.string().default('deepseek-official'),
      model: z.string().default('deepseek-flash'),
      reasoningEffort: z.union(['off', 'low', 'high', 'max'] as const).default('low'),
      maxOutputTokens: z.number().step(1).min(1000).default(32_000),
      timeoutMs: z.number().step(1).min(10_000).default(180_000),
      maxFavouredTerms: z.number().step(1).min(0).max(1000).default(100),
      maxPromptTerms: z.number().step(1).min(0).default(200),
      confirmAfterMeetings: z.number().step(1).min(1).default(2),
      confirmHighCertainty: z.boolean().default(true),
    }).default({
      enabled: true, intervalMs: 600_000, minSpanMs: 60_000, maxSpanMs: 600_000, provider: 'deepseek-official', model: 'deepseek-flash',
      reasoningEffort: 'low', maxOutputTokens: 32_000, timeoutMs: 180_000, maxFavouredTerms: 100, maxPromptTerms: 200,
      confirmAfterMeetings: 2, confirmHighCertainty: true,
    }),
  })

  private readonly owners = new Map<SessionId, OwnedSession>()
  private readonly lifetime = new AbortController()
  private uplink: AudioUplink | undefined
  private readonly assistant: AssistantHost | undefined
  /** Memoized handle on the voiceprint domain; opened at most once, closed on disposal. */
  private voiceprintDomainOpen: Promise<Domain<typeof voiceprintDomainSpec>> | undefined
  private readonly recordingStore: RecordingStore
  private readonly trash: MeetingTrash
  /** Durable vocabulary shared by every Session. */
  private readonly vocabulary: VocabularyStore
  private readonly usage: MeetingUsage

  /**
   * @param ctx - Host context carrying the ASR registry, projections, and typed Remote.
   * @param config - validated defaults and bounds.
   */
  constructor(ctx: Context, private readonly config: Config) {
    super(ctx, 'meetingController', { namespace: 'meeting' })
    if (config.defaultLanguage !== undefined && !isSpeechLanguage(config.defaultLanguage)) {
      throw new Error(`meeting-controller: invalid defaultLanguage "${config.defaultLanguage}"`)
    }
    ctx.sessionProjections.register(meetingProjection)
    this.recordingStore = new RecordingStore(config.meetingsRoot ?? join(resolveDshHome(), 'meetings'))
    this.usage = new MeetingUsage(this.recordingStore.root, error => ctx.logger.warn(`Could not save meeting usage: ${String(error)}`))
    installMeetingUsage(ctx, this.recordingStore.root, this.usage,
      session => (ctx.sessionProjections.stateOf(session, 'meeting')?.meetings.length ?? 0) > 0)
    this.trash = new MeetingTrash(this.recordingStore.root, config.sessionsRoot ?? join(resolveDshHome(), 'sessions'), config.trashRetentionDays * 86_400_000)
    void this.trash.sweep(id => this.ctx.get('agents')?.get(id as SessionId) !== undefined, Date.now(), message => ctx.logger.warn(message))
      .catch((error: unknown) => { ctx.logger.warn(`meeting trash sweep failed: ${String(error)}`) })
    this.vocabulary = new VocabularyStore(ctx, config.correction)
    this.assistant = config.assistant ? new AssistantHost(ctx, config.assistant) : undefined
    ctx.inject(['systemPrompt'], (scope) => {
      scope.systemPrompt.context({
        name: 'meeting:transcript',
        order: 80,
        text: (context) => {
          const session = context.agent?.session
          const state = session === undefined ? undefined : ctx.sessionProjections.stateOf(session, 'meeting')
          return state === undefined ? '' : renderTranscript(state, config.contextMaxChars)
        },
      })
    })
    ctx.inject(['connection', 'webServer'], (webCtx) => {
      const uplink = new AudioUplink(config.maxFrameBytes, address => this.sink(address))
      webCtx.effect(() => {
        this.uplink = uplink
        const unregister = webCtx.webServer.registerUpgrade({
          path: MEETING_AUDIO_PATH,
          handler: (req, socket, head) => {
            const rejection = webCtx.connection.requestRejection(req)
            if (rejection !== undefined) { webCtx.webServer.rejectUpgrade(socket, rejection); return }
            uplink.handleUpgrade(req, socket, head)
          },
        })
        return async () => {
          unregister()
          this.uplink = undefined
          await uplink.close()
        }
      }, `meeting-controller: ${MEETING_AUDIO_PATH} WebSocket`)
      webCtx.connection.fetch.register({
        path: MEETING_RECORDING_PATH,
        methods: ['GET', 'HEAD'],
        requestBody: 'buffered',
        fetch: request => this.recordingResponse(request),
      })
    })
    ctx.effect(() => async () => {
      this.lifetime.abort(new Error('Meeting controller disposed'))
      await Promise.all([...this.owners].map(([id, owner]) => this.disposeOwner(id, owner)))
      await this.voiceprintDomainOpen?.then(domain => domain.close(), () => {})
      await this.vocabulary.close().catch(() => undefined)
      await this.usage.flush()
    }, 'meeting-controller.meetings')
  }

  /** Usage for the selected meeting workspace and for all recorded meeting calls. */
  @Remote
  meetingUsage(sessionId: string | null): Promise<MeetingUsageReport> {
    return this.usage.report(sessionId)
  }

  private async openMeteredStream(agent: Agent, provider: AsrProvider, request: AsrOpenRequest): Promise<AsrStream> {
    const stream = await provider.open(request)
    const connectedAt = performance.now()
    let audioMs = 0
    const finish = this.usage.speech(agent.id, 'recognition', provider.id,
      () => provider.id === 'assemblyai' ? performance.now() - connectedAt : audioMs,
      request.diarize, Boolean(request.vocabulary?.length))
    return {
      write(pcm16) { stream.write(pcm16); audioMs += pcm16.byteLength / BYTES_PER_MS },
      end: () => stream.end(),
      segments: {
        async *[Symbol.asyncIterator]() {
          try { yield* stream.segments }
          finally { finish() }
        },
      },
      ...stream.updateVocabulary ? { updateVocabulary: (terms: readonly string[]) => stream.updateVocabulary!(terms) } : {},
    }
  }

  private async transcribeMeteredFile(agent: Agent, provider: AsrProvider, request: AsrFileRequest): Promise<readonly AsrSegment[]> {
    const transcribe = provider.transcribeFile
    if (transcribe === undefined) throw new Error('The provider cannot transcribe recordings')
    const file = await stat(request.path).catch(() => undefined)
    const audioMs = file === undefined || file.size < WAV_HEADER_BYTES ? undefined : (file.size - WAV_HEADER_BYTES) / BYTES_PER_MS
    const finish = this.usage.speech(agent.id, 'refine', provider.id, () => audioMs, request.diarize, Boolean(request.vocabulary?.length))
    let accepted = false
    try {
      const segments = await transcribe.call(provider, request)
      accepted = true
      return segments
    } finally { finish(accepted) }
  }

  /**
   * Enroll the user's reference voice, replacing only the selected sample.
   * @param request - the voiceprint provider id and a reference clip as base64 PCM16.
   * @throws a `meeting/voice-not-enrolled` RemoteError when the voiceprint seam is not mounted or
   * `request.providerId` is not registered on it.
   */
  @Remote
  async enrollVoice(request: EnrollVoiceRequest): Promise<void> {
    if (request.language !== undefined && request.language !== 'zh' && request.language !== 'en') {
      throw new Error('Voiceprint sample language must be en or zh')
    }
    const voiceprint = this.ctx.get('voiceprint')
    if (voiceprint === undefined) {
      throw new RemoteError('meeting/voice-not-enrolled', 'Local speaker verification is not configured on this deployment', {})
    }
    let provider
    try {
      provider = voiceprint.get(request.providerId as VoiceprintProviderId)
    } catch (error) {
      throw new RemoteError('meeting/voice-not-enrolled', error instanceof Error ? error.message : String(error), {})
    }
    const pcm16 = Uint8Array.from(Buffer.from(request.clip, 'base64'))
    const embedding = await provider.enroll({ pcm16, sampleRate: 16000 })
    if (embedding.length === 0 || !embedding.every(Number.isFinite)) throw new Error('The recording did not produce a valid voiceprint')
    const domain = await this.openVoiceprintDomain()
    await domain.table('profile').put(VOICEPRINT_SAMPLE_KEYS[request.language ?? 'legacy'], {
      providerId: provider.id, embedding: [...embedding], enrolledAt: new Date().toISOString(),
    })
  }

  /**
   * Whether a voice is currently enrolled for mic-channel verification.
   * @returns `true` once `enrollVoice` has succeeded at least once on this deployment; `false`
   * when nothing is enrolled yet, or the voiceprint seam is not mounted.
   */
  @Remote
  async voiceEnrolled(): Promise<boolean> {
    const status = await this.voiceprintStatus()
    return status.legacy || status.zh || status.en
  }

  /** Report which reference samples are saved without returning the embeddings. */
  @Remote
  async voiceprintStatus(): Promise<VoiceprintStatus> {
    try {
      const domain = await this.openVoiceprintDomain()
      const profiles = domain.table('profile')
      return {
        legacy: profiles.get(VOICEPRINT_SAMPLE_KEYS.legacy) !== undefined,
        zh: profiles.get(VOICEPRINT_SAMPLE_KEYS.zh) !== undefined,
        en: profiles.get(VOICEPRINT_SAMPLE_KEYS.en) !== undefined,
      }
    } catch {
      return { legacy: false, zh: false, en: false }
    }
  }

  /**
   * Create the working directory for a new meeting Session, so the meeting's files never land in a code workspace.
   * @returns the absolute directory, named by Host-local date and time under the meetings root.
   */
  @Remote
  async createMeetingDirectory(): Promise<string> {
    return await this.recordingStore.createMeetingDirectory(new Date())
  }

  /**
   * List the Session's saved recordings, oldest first.
   * @param agent - Session owner supplied by the Gateway.
   * @returns each finished WAV with its start time, duration, and size; recordings still running or never saved are absent.
   */
  @Remote
  async recordings(agent: Agent): Promise<MeetingRecordingInfo[]> {
    const meetings = this.ctx.sessionProjections.stateOf(agent.session, 'meeting')?.meetings ?? []
    const startedAt = new Map(meetings.map(meeting => [meeting.meetingId, meeting.startedAt]))
    return (await this.recordingStore.list(agent.id)).flatMap((recording) => {
      const start = startedAt.get(recording.meetingId)
      return start === undefined ? [] : [{
        meetingId: recording.meetingId, startedAt: start, bytes: recording.bytes,
        durationMs: Math.round(Math.max(0, recording.bytes - WAV_HEADER_BYTES) / BYTES_PER_MS),
      }]
    })
  }

  /** Remove one stopped recording from the session without deleting its other recordings. */
  @Remote
  async deleteRecording(agent: Agent, meetingId: MeetingId): Promise<void> {
    const owner = this.owner(agent)
    const record = this.ctx.sessionProjections.stateOf(agent.session, 'meeting')?.meetings.find(meeting => meeting.meetingId === meetingId)
    if (record === undefined || record.stoppedAt === undefined || owner.refining || owner.summaries?.has(meetingId)
      || owner.meeting?.info.id === meetingId && (owner.meeting.info.phase !== 'stopped' || owner.meeting.correction.job)) {
      throw new RemoteError('meeting/unavailable', 'The recording is unavailable or still processing', {})
    }
    const deleting = owner.deletingRecordings ??= new Set()
    if (deleting.has(meetingId)) throw new Error('Recording deletion is already in progress')
    deleting.add(meetingId)
    try {
      const recording = await this.recordingStore.find(agent.id, meetingId)
      const recycle = recording === undefined ? undefined : join(dirname(recording.path), '.trash')
      const backup = recycle === undefined || recording === undefined ? undefined : join(recycle, recording.fileName)
      if (recording && recycle && backup) {
        await mkdir(recycle, { recursive: true })
        await rename(recording.path, backup)
      }
      try { agent.session.append('meeting/deleted', { meetingId }) }
      catch (error) {
        if (recording && backup) await rename(backup, recording.path)
        throw error
      }
    } finally { deleting.delete(meetingId) }
  }

  /** Request minutes for a finished recording, including meetings saved before this feature. */
  @Remote
  generateMeetingSummary(agent: Agent, meetingId: MeetingId): void {
    const owner = this.owner(agent)
    if (!this.startSummary(owner, meetingId, owner.refining)) {
      throw new RemoteError('meeting/unavailable', 'A finished recording with a transcript is required', {})
    }
  }

  private startSummary(owner: OwnedSession, meetingId: MeetingId, preparation?: Promise<unknown>): boolean {
    const { agent } = owner
    const read = () => this.ctx.sessionProjections.stateOf(agent.session, 'meeting')?.meetings.find(meeting => meeting.meetingId === meetingId)
    const record = read()
    if (this.lifetime.signal.aborted || owner.cleanup || owner.deletingRecordings?.has(meetingId) || record?.stoppedAt === undefined
      || (!preparation && !record.segments.some(segment => segment.text.trim()))) return false
    const summaries = owner.summaries ??= new Map()
    if (summaries.has(meetingId)) return true
    const publish = (summary: MeetingSummary) => agent.session.append('meeting/summary', { meetingId, summary })
    publish({ status: 'pending' })
    const work = (async () => {
      await preparation?.catch(() => undefined)
      if (this.lifetime.signal.aborted) return
      const current = read()
      if (!current) return
      if (!current.segments.some(segment => segment.text.trim())) {
        publish({ status: 'failed', error: 'The recording has no transcript' })
        return
      }
      try {
        const text = await summarizeMeeting(this.ctx, agent, current, this.config.correction, this.lifetime.signal)
        if (!this.lifetime.signal.aborted) publish({ status: 'complete', text })
      } catch (error) {
        if (!this.lifetime.signal.aborted) publish({ status: 'failed', error: error instanceof Error ? error.message : String(error) })
      }
    })().finally(() => summaries.delete(meetingId))
    summaries.set(meetingId, work)
    void work.catch((error: unknown) => this.ctx.logger.warn('Meeting summary could not be saved', error))
    return true
  }

  /**
   * Describe the providers a browser can pick and the deployment defaults.
   * @returns registered providers and defaults; the default provider may be absent from the list when misconfigured.
   */
  @Remote
  environment(): MeetingEnvironment {
    const voiceprintProviderId = this.ctx.get('voiceprint')?.list()[0]?.id
    return {
      providers: this.ctx.asr.list(),
      defaultProvider: this.config.defaultProvider,
      ...this.defaultRefineProvider(),
      defaultLanguage: this.config.defaultLanguage ?? FALLBACK_LANGUAGE,
      ...voiceprintProviderId === undefined ? {} : { voiceprintProviderId },
    }
  }

  /**
   * List the vocabulary shared by all meeting Sessions.
   * @returns every stored term, newest change first.
   */
  @Remote
  async listVocabulary(): Promise<MeetingVocabularyTerm[]> {
    return (await this.vocabulary.list()).map(record => ({
      term: record.term, heardAs: [...record.heardAs], status: record.status, source: record.source,
      meetings: record.meetings.length, updatedAt: record.updatedAt,
    }))
  }

  /**
   * Add, edit or confirm a vocabulary term; the stored record takes the given spelling and status.
   * @param request - spelling, known misrecognitions and status.
   */
  @Remote
  async saveVocabularyTerm(request: MeetingVocabularySaveRequest): Promise<void> {
    await this.vocabulary.save(request.term, request.heardAs ?? [], request.status)
  }

  /**
   * Remove a vocabulary term.
   * @param term - any spelling of the stored term.
   */
  @Remote
  async deleteVocabularyTerm(term: string): Promise<void> {
    await this.vocabulary.remove(term)
  }

  /**
   * Delete a finished meeting: it leaves the meeting list at once and its files move to the trash for `trashRetentionDays`.
   * Sessions outside the meetings root are refused, so a code workspace is never touched.
   * @param sessionId - the meeting Session.
   * @throws when the Session is unknown, recording, re-transcribing, running, outside the meetings root, or shares its directory.
   */
  @Remote
  async deleteMeeting(sessionId: string): Promise<void> {
    const id = sessionId as SessionId
    const records = await this.ctx.get('sessionQuery')?.listSessions()
    if (records === undefined) throw new RemoteError('meeting/unavailable', 'Session listing is unavailable, so the meeting cannot be located', {})
    const record = records.find(item => item.header.id === id)
    if (record === undefined) throw new RemoteError('meeting/unavailable', `Session "${sessionId}" does not exist`, {})
    const cwd = record.header.cwd
    if (!this.trash.ownsMeetingDirectory(cwd)) throw new RemoteError('meeting/unavailable', 'Only meetings in their own meeting directory can be deleted', {})
    if (records.some(item => item.header.id !== id && item.header.cwd === cwd)) throw new RemoteError('meeting/unavailable', 'Another Session uses this meeting directory', {})
    const owner = this.owners.get(id)
    if (owner?.meeting !== undefined) throw new RemoteError('meeting/unavailable', 'Stop the recording before deleting this meeting', {})
    if (owner?.refining !== undefined) throw new RemoteError('meeting/unavailable', 'Wait for the re-transcription to finish before deleting this meeting', {})
    const agent = this.ctx.get('agents')?.get(id)
    if (agent?.status === 'running') throw new RemoteError('meeting/unavailable', 'Wait for the running task to finish before deleting this meeting', {})
    await this.trash.discard(id, cwd, Date.now())
    if (agent === undefined && await this.trash.moveSessionLog(id)) this.ctx.emit('api-session/removed', id)
  }

  /** @returns the Session ids of every deleted meeting, which the meeting list hides. */
  @Remote
  async deletedMeetings(): Promise<string[]> {
    return await this.trash.list()
  }

  /**
   * Follow shared background and private answers without starting audio capture.
   * @param agent - Session owner.
   * @param active - permits assistance outside a recording while following.
   * @param signal - viewer lifetime.
   * @returns shared Note and private answer snapshots.
   */
  @Remote({ mode: 'stream' })
  followAssistant(agent: Agent, active: boolean, signal: AbortSignal): AsyncIterable<AssistantSnapshot> {
    if (!this.assistant) throw new Error('Meeting assistant is not configured')
    return this.assistant.follow(agent, active, signal)
  }

  /**
   * Change only the meeting assistance model; null restores its configured default.
   * @param agent - owning Session.
   * @param selection - independent auxiliary model selection.
   */
  @Remote
  async selectAssistantModel(agent: Agent, selection: AssistantModelSelection | null): Promise<void> {
    if (!this.assistant) throw new Error('Meeting assistant is not configured')
    await this.assistant.selectModel(agent, selection)
  }

  /**
   * Change the authoritative mode and cancel superseded requests.
   * @param agent - Session owner.
   * @param mode - freezes Note or resumes observation updates.
   */
  @Remote
  assistantMode(agent: Agent, mode: 'observe' | 'instant'): void {
    if (!this.assistant) throw new Error('Meeting assistant is not configured')
    this.assistant.runtime(agent).setMode(mode)
  }

  /**
   * Save and pin replacement background in either mode; automatic Observe refresh cannot overwrite it.
   * @param agent - Session owner.
   * @param text - replacement background within the configured limit.
   */
  @Remote
  saveAssistantNote(agent: Agent, text: string): void {
    if (!this.assistant || !this.config.assistant) throw new Error('Meeting assistant is not configured')
    if (text.length > this.config.assistant.maxOutputChars) throw new Error('Note exceeds configured character limit')
    this.assistant.runtime(agent).editNote(text)
  }

  /**
   * Regenerate background in either mode, even without new speech. Successful refresh unpins the saved background.
   * @param agent - Session owner.
   */
  @Remote
  refreshAssistantNote(agent: Agent): void {
    if (!this.assistant) throw new Error('Meeting assistant is not configured')
    this.assistant.runtime(agent).refreshNote(true)
  }

  /** Exercise the real assistance pipeline with typed speech, without acquiring audio. */
  @Remote
  testAssistantQuestion(agent: Agent, text: string): void {
    const question = text.trim()
    if (!this.assistant) throw new Error('Meeting assistant is not configured')
    if (!question || question.length > 4000) throw new Error('Test question must contain 1–4000 characters')
    const live = this.owners.get(agent.id)?.meeting
    if (live && live.info.phase !== 'stopped') throw new Error('End the audio meeting before running a text test')
    const meetingId = randomUUID() as MeetingId
    this.assistant.beginMeeting(agent, meetingId)
    this.assistant.runtime(agent).setMode('instant')
    agent.session.append('meeting/start', { meetingId, provider: 'text-test' as AsrProviderId, providerLabel: '文字测试', sources: { mic: false, others: false } })
    agent.session.append('meeting/segment', { meetingId, source: 'others', speaker: 'S2', text: question, startMs: 0, endMs: 1 })
    agent.session.append('meeting/stop', { meetingId, reason: 'user', segments: 1 })
    this.finishAssistantMeeting(agent, meetingId)
  }

  /**
   * Start one meeting: open a provider stream per enabled source and log `meeting/start`.
   * @param agent - Session owner supplied by the Gateway.
   * @param request - provider, language, and sources.
   * @param signal - request cancellation while providers connect.
   * @returns the recording meeting.
   */
  @Remote
  async start(agent: Agent, request: MeetingStartRequest, signal: AbortSignal): Promise<MeetingInfo> {
    this.lifetime.signal.throwIfAborted()
    signal.throwIfAborted()
    const owner = this.owner(agent)
    if (owner.cleanup !== undefined) throw new Error('Meeting Session is closing')
    if (owner.starting !== undefined) throw new Error('This Session is already starting a meeting')
    const live = owner.meeting
    if (live !== undefined && live.info.phase !== 'stopped') {
      throw new RemoteError('meeting/active', 'This Session is already recording a meeting', { meetingId: live.info.id })
    }
    if (!request.sources.mic && !request.sources.others) throw new Error('A meeting needs at least one audio source')
    const providerId = request.provider as AsrProviderId
    let provider
    try {
      provider = this.ctx.asr.get(providerId)
    } catch (error) {
      throw new RemoteError('meeting/provider-failed', error instanceof Error ? error.message : String(error), { provider: request.provider, source: 'mic' })
    }
    const supported = provider.languages ?? BASIC_SPEECH_LANGUAGES
    const language = request.language ?? chooseSpeechLanguage(supported, this.config.defaultLanguage, FALLBACK_LANGUAGE)
    if (language === undefined || !supported.includes(language)) {
      throw new RemoteError('meeting/provider-failed', `${provider.label} does not support the selected meeting language (${language ?? 'none'}).`,
        { provider: request.provider, source: request.sources.mic ? 'mic' : 'others' })
    }
    let micVerification: MicVerification | undefined
    if (request.sources.mic) {
      // Channel choice and headphones never establish identity. Only a usable enrolled profile can.
      const profiles = await this.resolveAvailableMicVoice()
      if (profiles !== undefined) micVerification = new MicVerification(profiles, this.config.micVerificationRetentionMs, language)
    }
    const abort = new AbortController()
    let finishStart!: () => void
    owner.starting = { abort, done: new Promise<void>((resolve) => { finishStart = resolve }) }
    const stop = (): void => { abort.abort(new Error('meeting start aborted')) }
    signal.addEventListener('abort', stop, { once: true })
    const sources = (['mic', 'others'] as const).filter(source => request.sources[source])
    const streams = new Map<MeetingSource, AsrStream>()
    try {
      // Synchronous unless a crashed recording needs its audio mixed, so a normal start keeps opening providers in the calling tick.
      const recovering = this.reconcile(agent)
      if (recovering !== undefined) {
        await recovering
        abort.signal.throwIfAborted()
      }
      const vocabulary = await this.vocabulary.favoured(this.config.correction.maxFavouredTerms).catch(() => [] as string[])
      let failure: { source: MeetingSource; error: unknown } | undefined
      await Promise.allSettled(sources.map(async (source) => {
        try {
          const stream = await this.openMeteredStream(agent, provider, {
            ...languageHint(language), vocabulary,
            diarize: source === 'others' || micVerification === undefined,
            signal: AbortSignal.any([abort.signal, this.lifetime.signal]),
          })
          streams.set(source, stream)
        } catch (error) {
          failure ??= { source, error }
          abort.abort(new Error('meeting start failed'))
          throw error
        }
      }))
      if (failure !== undefined) {
        throw new RemoteError('meeting/provider-failed', failure.error instanceof Error ? failure.error.message : String(failure.error),
          { provider: request.provider, source: failure.source })
      }
      const recordingsDir = this.config.recordAudio ? await this.recordingStore.prepare(agent.id, agent.session.header.cwd) : undefined
      signal.throwIfAborted()
      abort.signal.throwIfAborted()
      this.lifetime.signal.throwIfAborted()
      const id = randomUUID() as MeetingId
      const event = agent.session.append('meeting/start', {
        meetingId: id, provider: provider.id, providerLabel: provider.label,
        language, sources: request.sources,
      })
      const meeting: LiveMeeting = {
        info: {
          id, provider: provider.id, providerLabel: provider.label,
          language,
          sources: request.sources, phase: 'recording', startedAt: event.time, segments: 0,
        },
        abort, channels: [], speakers: new Map(), partials: new Map(), refinedUntilMs: 0,
        liveSegments: [], correction: newCorrectionState(), vocabulary,
        ...request.refineProvider === undefined ? {} : { refineProvider: request.refineProvider },
        ...micVerification === undefined ? {} : { micVerification },
        ...recordingsDir === undefined ? {} : { recorder: new MeetingRecorder(recordingsDir, id, event.time) },
      }
      owner.meeting = meeting
      this.assistant?.beginMeeting(agent, id)
      if (vocabulary.length > 0) agent.session.append('meeting/vocabulary', { meetingId: id, terms: [...vocabulary] })
      if (this.config.correction.enabled) {
        meeting.correctionTimer = setInterval(() => { this.correctLive(owner, meeting, false) }, this.config.correction.intervalMs)
        meeting.correctionTimer.unref()
      }
      if (meeting.recorder !== undefined && meeting.refineProvider !== null && this.config.liveRefineIntervalMs > 0) {
        meeting.windowTimer = setInterval(() => { this.refineWindow(owner, meeting) }, this.config.liveRefineIntervalMs)
        meeting.windowTimer.unref()
      }
      for (const [source, stream] of streams) {
        meeting.channels.push({ source, stream, pump: this.pump(owner, meeting, source, stream) })
      }
      this.broadcast(owner, { type: 'state', info: meeting.info })
      return meeting.info
    } catch (error) {
      abort.abort(error)
      await Promise.allSettled([...streams.values()].map(async (stream) => {
        for await (const _segment of stream.segments) { /* Drain aborted streams before releasing ownership. */ }
      }))
      throw error
    } finally {
      signal.removeEventListener('abort', stop)
      owner.starting = undefined
      finishStart()
    }
  }

  /**
   * Stop the recording meeting: end provider streams, wait for their final segments, log `meeting/stop`.
   * @param agent - Session owner supplied by the Gateway.
   * @param meetingId - the meeting to stop; a stale id is refused.
   * @returns the stopped meeting.
   */
  @Remote
  async stop(agent: Agent, meetingId: MeetingId): Promise<MeetingInfo> {
    const owner = this.owner(agent)
    const meeting = owner.meeting
    if (meeting === undefined || meeting.info.id !== meetingId || meeting.info.phase === 'stopped') {
      throw new RemoteError('meeting/unavailable', 'No recording meeting carries this identity in this Session', {})
    }
    return await this.stopMeeting(owner, meeting, 'user')
  }

  /**
   * Re-transcribe a stopped meeting's saved recording in one request and replace its live transcript with the result.
   * The outcome is logged as `meeting/refined` or `meeting/refine-failed`; this call returns once the job has started.
   * @param agent - Session owner supplied by the Gateway.
   * @param request - the stopped meeting whose recording to re-transcribe, as its id or with a preferred provider.
   * @throws a `meeting/unavailable` RemoteError when the meeting is unknown, still recording, or has no saved recording; an Error when another re-transcription is running or no provider can transcribe files.
   */
  @Remote
  async refineMeeting(agent: Agent, request: string | MeetingRefineRequest): Promise<void> {
    const { meetingId, provider: chosen } = typeof request === 'string' ? { meetingId: request, provider: undefined } : request
    const owner = this.owner(agent)
    const record = this.ctx.sessionProjections.stateOf(agent.session, 'meeting')?.meetings.find(meeting => meeting.meetingId === meetingId)
    const live = owner.meeting
    const recording = record === undefined || record.stoppedAt === undefined || live?.info.id === record.meetingId && live.info.phase !== 'stopped'
      ? undefined : await this.recordingStore.find(agent.id, record.meetingId)
    if (record === undefined || recording === undefined || owner.deletingRecordings?.has(record.meetingId)
      || !this.ctx.sessionProjections.stateOf(agent.session, 'meeting')?.meetings.some(meeting => meeting.meetingId === record.meetingId)) {
      throw new RemoteError('meeting/unavailable', 'No stopped meeting with a saved recording carries this identity in this Session', {})
    }
    if (owner.refining !== undefined) throw new Error('A recording is already being re-transcribed')
    this.refineProviderFor(record.provider, chosen, record.language)
    this.beginRefine(owner, {
      meetingId: record.meetingId, path: recording.path, sources: record.sources ?? { mic: true, others: false }, preferred: record.provider,
      ...chosen === undefined ? {} : { chosen },
      ...record.language === undefined ? {} : { language: record.language },
    })
  }

  /**
   * Follow the Session's meeting state: a snapshot, then partial text and state changes.
   * @param agent - Session owner supplied by the Gateway.
   * @param signal - physical stream cancellation.
   * @returns ordered frames for this follower.
   */
  @Remote({ mode: 'stream' })
  follow(agent: Agent, signal: AbortSignal): AsyncIterable<MeetingFrame> {
    const owner = this.owner(agent)
    // A pending event survives a Host restart, but the corresponding in-memory work does not.
    const state = this.ctx.sessionProjections.stateOf(agent.session, 'meeting')
    for (const record of state?.meetings ?? []) {
      if (record.summary?.status !== 'pending' || owner.summaries?.has(record.meetingId)) continue
      agent.session.append('meeting/summary', {
        meetingId: record.meetingId,
        summary: { status: 'failed', error: 'Summary generation was interrupted', interrupted: true },
      })
    }
    const follower = new RemoteStreamFollower<MeetingFrame>(
      this.config.maxBufferedBytes,
      'Meeting follower exceeded its buffer; reconnect to recover the current state',
    )
    owner.followers.add(follower)
    follower.push({
      type: 'snapshot', sequence: ++owner.sequence,
      info: owner.meeting?.info ?? null, partials: [...(owner.meeting?.partials.values() ?? [])],
    })
    const read = follower.read(signal)
    const followers = owner.followers
    return {
      async *[Symbol.asyncIterator]() {
        try {
          yield* read
        } finally {
          followers.delete(follower)
        }
      },
    }
  }

  /**
   * Re-transcribe the audio recorded since the previous window and replace that stretch of the live transcript.
   * A window ends `liveRefineTailMs` before the newest audio; failures are logged and the next tick tries again.
   */
  private refineWindow(owner: OwnedSession, meeting: LiveMeeting): void {
    const recorder = meeting.recorder
    if (recorder === undefined || meeting.refineProvider === null || meeting.windowJob !== undefined || meeting.info.phase !== 'recording') return
    let provider: AsrProvider
    try { provider = this.refineProviderFor(meeting.info.provider, meeting.refineProvider, meeting.info.language) }
    catch (_unsupported) { return /* Without a whole-file provider the live transcript stands. */ }
    const base = { meetingId: meeting.info.id, provider: provider.id, providerLabel: provider.fileLabel ?? provider.label }
    const session = owner.agent.session
    const target = join(recorder.dir, `.${meeting.info.id}.window.wav`)
    const replaceFrom = meeting.refinedUntilMs
    const job = (async () => {
      try {
        const span = await extractWindow(recorder.dir, meeting.info.id, Math.max(0, replaceFrom - this.config.liveRefineOverlapMs), Number.MAX_SAFE_INTEGER / BYTES_PER_MS, target)
        const replaceTo = span === undefined ? 0 : span.toMs - this.config.liveRefineTailMs
        if (span === undefined || replaceTo - replaceFrom < 1000) return
        const transcribed = await this.transcribeMeteredFile(owner.agent, provider, {
          path: target, diarize: true, signal: meeting.abort.signal, vocabulary: meeting.vocabulary,
          ...languageHint(meeting.info.language),
        })
        if (meeting.info.phase !== 'recording' || meeting.abort.signal.aborted) return
        const inside = transcribed
          .map(segment => ({ ...segment, startMs: segment.startMs + span.fromMs, endMs: segment.endMs + span.fromMs }))
          .filter(segment => segment.startMs >= replaceFrom && segment.startMs < replaceTo)
        meeting.refinedUntilMs = replaceTo
        if (inside.length === 0) return
        const live = this.ctx.sessionProjections.stateOf(session, 'meeting')?.meetings.find(record => record.meetingId === meeting.info.id)?.segments ?? []
        const speakers = windowSpeakers(inside, live, replaceFrom, replaceTo)
        session.append('meeting/refined', {
          ...base, source: meeting.info.sources.mic ? 'mic' : 'others', range: { fromMs: replaceFrom, toMs: replaceTo },
          segments: inside.map(segment => ({ speaker: speakers.get(segment.speaker ?? '') ?? 'S1', text: segment.text, startMs: segment.startMs, endMs: segment.endMs })),
        })
      } catch (failure) {
        if (meeting.abort.signal.aborted || this.lifetime.signal.aborted) return
        session.append('meeting/refine-failed', { ...base, error: failure instanceof Error ? failure.message : String(failure) })
      } finally {
        await rm(target, { force: true })
      }
    })().finally(() => { meeting.windowJob = undefined })
    meeting.windowJob = job
    void job.catch(() => undefined)
  }

  /** The provider `refineProviderFor` picks when the browser names none, reported to pickers. */
  private defaultRefineProvider(): { refineProvider?: string } {
    try { return { refineProvider: this.refineProviderFor('').id } }
    catch (_unsupported) { return {} /* No mounted provider transcribes files; the picker stays empty. */ }
  }

  /** Pick the provider for a whole-file transcription: the browser's choice, the configured one, the meeting's own, then any registered provider that supports it. */
  private refineProviderFor(preferred: string, chosen?: string, language?: string): AsrProvider {
    const ids = [chosen, this.config.refineProvider, preferred, ...this.ctx.asr.list().map(provider => provider.id)]
    for (const id of ids) {
      if (id === undefined || id === '') continue
      let provider: AsrProvider
      try { provider = this.ctx.asr.get(id as AsrProviderId) }
      catch (_unregistered) { continue /* A configured or recorded id may name a provider this deployment no longer mounts. */ }
      if (provider.transcribeFile === undefined) continue
      if (language === undefined || (provider.fileLanguages ?? BASIC_SPEECH_LANGUAGES).includes(language)) return provider
      if (id === chosen) throw new Error(`${provider.fileLabel ?? provider.label} cannot calibrate a recording in "${language}".`)
    }
    throw new Error(language === undefined ? 'No registered speech provider can transcribe a finished recording'
      : `No registered speech provider can calibrate a recording in "${language}".`)
  }

  /**
   * Run one correction pass over the stretch not yet corrected. While recording, the stretch ends where the window
   * re-transcriptions have reached (or `liveRefineTailMs` before the newest speech without windows) and must span
   * `minSpanMs`; the `final` pass after stop covers everything left. Passes of one meeting never overlap.
   */
  private correctLive(owner: OwnedSession, meeting: LiveMeeting, final: boolean): void {
    const state = meeting.correction
    if (state.job !== undefined) return
    if (!final && meeting.info.phase !== 'recording') return
    const lastEnd = Math.max(0, ...meeting.liveSegments.map(segment => segment.endMs))
    const toMs = final ? lastEnd + 1
      : meeting.recorder !== undefined && meeting.refineProvider !== null && this.config.liveRefineIntervalMs > 0 ? meeting.refinedUntilMs : lastEnd - this.config.liveRefineTailMs
    const fromMs = state.correctedUntilMs
    if (toMs <= fromMs || (!final && toMs - fromMs < this.config.correction.minSpanMs)) return
    const policy = this.config.correction
    state.job = (async () => {
      for (const part of splitStretch(fromMs, toMs, policy.maxSpanMs)) {
        if (this.lifetime.signal.aborted) return
        const alternative = meeting.liveSegments.filter(segment => segment.startMs >= part.fromMs && segment.startMs < part.toMs)
        const outcome = await correctStretch(this.ctx, owner.agent, meeting.info.id, { ...part, alternative }, state, this.vocabulary, policy, this.lifetime.signal)
        if (outcome.vocabularyChanged && meeting.info.phase === 'recording') await this.refreshVocabulary(owner, meeting)
      }
    })().finally(() => { state.job = undefined })
    void state.job.catch(() => undefined)
  }

  /** Re-send the favoured terms to the live streams when they changed. */
  private async refreshVocabulary(owner: OwnedSession, meeting: LiveMeeting): Promise<void> {
    const next = await this.vocabulary.favoured(this.config.correction.maxFavouredTerms).catch(() => undefined)
    if (next === undefined || next.join('\n') === meeting.vocabulary.join('\n') || meeting.info.phase !== 'recording') return
    meeting.vocabulary = next
    for (const channel of meeting.channels) channel.stream.updateVocabulary?.(next)
    owner.agent.session.append('meeting/vocabulary', { meetingId: meeting.info.id, terms: [...next] })
  }

  /**
   * Correct a whole re-transcribed meeting, comparing it with the transcript it replaced.
   * @param agent - Session owner.
   * @param meetingId - the re-transcribed meeting.
   * @param before - the meeting's segments before the re-transcription replaced them.
   */
  private async correctWhole(agent: Agent, meetingId: MeetingId, before: readonly CorrectionSegment[]): Promise<void> {
    const segments = this.ctx.sessionProjections.stateOf(agent.session, 'meeting')?.meetings.find(meeting => meeting.meetingId === meetingId)?.segments ?? []
    const lastEnd = Math.max(0, ...segments.map(segment => segment.endMs))
    const state = newCorrectionState()
    for (const part of splitStretch(0, lastEnd + 1, this.config.correction.maxSpanMs)) {
      if (this.lifetime.signal.aborted) return
      const alternative = before.filter(segment => segment.startMs >= part.fromMs && segment.startMs < part.toMs)
      await correctStretch(this.ctx, agent, meetingId, { ...part, alternative }, state, this.vocabulary, this.config.correction, this.lifetime.signal)
    }
  }

  /** Start one background re-transcription; at most one runs per Session and its outcome is always logged. */
  private beginRefine(
    owner: OwnedSession,
    job: { meetingId: MeetingId; path: string; sources: MeetingSources; preferred: string; chosen?: string; language?: string },
  ): void {
    if (owner.refining !== undefined) return
    let provider: AsrProvider
    try { provider = this.refineProviderFor(job.preferred, job.chosen, job.language) }
    catch (_unsupported) { return /* A deployment with no whole-file provider keeps the live transcript. */ }
    const base = { meetingId: job.meetingId, provider: provider.id, providerLabel: provider.fileLabel ?? provider.label }
    const session = owner.agent.session
    const run = (async () => {
      session.append('meeting/refine-start', base)
      try {
        const vocabulary = await this.vocabulary.favoured(this.config.correction.maxFavouredTerms).catch(() => [] as string[])
        const segments = await this.transcribeMeteredFile(owner.agent, provider, {
          path: job.path, diarize: true, signal: this.lifetime.signal, vocabulary, ...languageHint(job.language),
        })
        if (segments.length === 0) throw new Error('The provider found no speech in the recording')
        const before = [...this.ctx.sessionProjections.stateOf(session, 'meeting')?.meetings.find(meeting => meeting.meetingId === job.meetingId)?.segments ?? []]
        const labels = new Map<string, string>()
        session.append('meeting/refined', {
          ...base, source: job.sources.mic ? 'mic' : 'others',
          segments: segments.map((segment) => {
            const key = segment.speaker ?? ''
            let speaker = labels.get(key)
            if (speaker === undefined) { speaker = `S${String(labels.size + 1)}`; labels.set(key, speaker) }
            return { speaker, text: segment.text, startMs: segment.startMs, endMs: segment.endMs }
          }),
        })
        if (this.config.correction.enabled) await this.correctWhole(owner.agent, job.meetingId, before)
      } catch (failure) {
        if (this.lifetime.signal.aborted) return
        session.append('meeting/refine-failed', { ...base, error: failure instanceof Error ? failure.message : String(failure) })
      }
    })().finally(() => { owner.refining = undefined })
    owner.refining = run
    void run.catch(() => undefined)
  }

  private owner(agent: Agent): OwnedSession {
    let owner = this.owners.get(agent.id)
    if (owner === undefined) {
      owner = { agent, followers: new Set(), sequence: 0 }
      this.owners.set(agent.id, owner)
      const owned = owner
      agent.ctx.effect(() => async () => { await this.disposeOwner(agent.id, owned) }, 'meeting-controller.owner')
    }
    return owner
  }

  private disposeOwner(id: SessionId, owner: OwnedSession): Promise<void> {
    if (owner.cleanup !== undefined) return owner.cleanup
    owner.cleanup = (async () => {
      if (owner.starting !== undefined) {
        owner.starting.abort.abort(new Error('Meeting Session closed during start'))
        await owner.starting.done
      }
      const meeting = owner.meeting
      if (meeting !== undefined && meeting.info.phase !== 'stopped') await this.stopMeeting(owner, meeting, 'session-closed')
      await Promise.allSettled(owner.summaries?.values() ?? [])
      for (const follower of owner.followers) follower.finish()
      owner.followers.clear()
      this.owners.delete(id)
    })()
    return owner.cleanup
  }

  /**
   * Close a `meeting/start` that never saw its `meeting/stop` (a Host that died mid-meeting), first
   * mixing whatever audio that recording left behind; a mix failure leaves the parts on disk.
   */
  private reconcile(agent: Agent): Promise<void> | undefined {
    const last = this.ctx.sessionProjections.stateOf(agent.session, 'meeting')?.meetings.at(-1)
    if (last === undefined || last.stoppedAt !== undefined) return undefined
    return (async () => {
      const dir = await this.recordingStore.directoryOf(agent.id)
      if (dir !== undefined) await mixRecording(dir, last.meetingId, last.startedAt).catch(() => undefined)
      agent.session.append('meeting/stop', { meetingId: last.meetingId, reason: 'session-closed', segments: last.segments.length })
    })()
  }

  /**
   * Serve one saved recording as WAV, honouring byte ranges so a media element can seek; errors never echo Host paths.
   * `disposition=inline` omits the attachment header for in-page playback.
   */
  private async recordingResponse(request: Request): Promise<Response> {
    const query = new URL(request.url).searchParams
    const sessionId = query.get('sessionId') ?? ''
    const meetingId = query.get('meetingId') ?? ''
    if (!isSafeSegment(sessionId) || !isSafeSegment(meetingId)) return new Response('missing or invalid sessionId or meetingId', { status: 400 })
    const recording = await this.recordingStore.find(sessionId, meetingId)
    if (recording === undefined) return new Response('recording not found', { status: 404 })
    const range = parseByteRange(request.headers.get('range'), recording.bytes)
    if (range === 'unsatisfiable') return new Response(null, { status: 416, headers: { 'content-range': `bytes */${String(recording.bytes)}` } })
    const span = range ?? { start: 0, end: recording.bytes - 1 }
    const headers = {
      'content-type': 'audio/wav',
      'content-length': String(span.end - span.start + 1),
      'accept-ranges': 'bytes',
      ...range === undefined ? {} : { 'content-range': `bytes ${String(span.start)}-${String(span.end)}/${String(recording.bytes)}` },
      ...query.get('disposition') === 'inline' ? {} : { 'content-disposition': `attachment; filename="meeting-${recording.fileName.slice(0, 17)}.wav"` },
      'cache-control': 'no-store',
    }
    const status = range === undefined ? 200 : 206
    if (request.method === 'HEAD') return new Response(null, { status, headers })
    const body = Readable.toWeb(createReadStream(recording.path, { start: span.start, end: span.end })) as ReadableStream<Uint8Array>
    return new Response(body, { status, headers })
  }

  /**
   * Open the voiceprint domain at most once and reuse the handle; a failed open is not cached, so
   * a deployment that mounts the seam later can still succeed on a subsequent call.
   * @returns the open domain.
   * @throws when no `storageDomain` service is mounted.
   */
  private openVoiceprintDomain(): Promise<Domain<typeof voiceprintDomainSpec>> {
    const storageDomain = this.ctx.get('storageDomain')
    if (storageDomain === undefined) {
      throw new RemoteError('meeting/voice-not-enrolled', 'Local speaker verification is not configured on this deployment', {})
    }
    this.voiceprintDomainOpen ??= storageDomain.open(voiceprintDomainSpec).catch((error: unknown) => {
      this.voiceprintDomainOpen = undefined
      throw error
    })
    return this.voiceprintDomainOpen
  }

  /** Load the reference samples whose providers can still compare them. */
  private async resolveAvailableMicVoice(): Promise<MicVoiceProfiles | undefined> {
    const voiceprint = this.ctx.get('voiceprint')
    if (voiceprint === undefined || voiceprint.list().length === 0) return undefined
    let domain
    try {
      domain = await this.openVoiceprintDomain()
    } catch (error) {
      if (error instanceof RemoteError) return undefined
      throw error
    }
    const table = domain.table('profile')
    const profiles: MicVoiceProfiles = {}
    for (const sample of ['zh', 'en', 'legacy'] as const) {
      const profile = table.get(VOICEPRINT_SAMPLE_KEYS[sample])
      if (profile === undefined) continue
      try { profiles[sample] = { provider: voiceprint.get(profile.providerId), embedding: profile.embedding } }
      catch { /* This sample's provider is absent; the others are still usable. */ }
    }
    return Object.keys(profiles).length > 0 ? profiles : undefined
  }

  private sink(address: AudioUplinkAddress): AudioSink | undefined {
    const meeting = this.owners.get(address.sessionId as SessionId)?.meeting
    if (meeting === undefined || meeting.info.id !== address.meetingId || meeting.info.phase !== 'recording') return undefined
    const channel = meeting.channels.find(candidate => candidate.source === address.source)
    if (channel === undefined) return undefined
    return {
      write: (pcm16) => {
        if (address.source === 'mic') meeting.micVerification?.append(pcm16)
        meeting.recorder?.write(address.source, pcm16)
        channel.stream.write(pcm16)
      },
    }
  }

  private async pump(owner: OwnedSession, meeting: LiveMeeting, source: MeetingSource, stream: AsrStream): Promise<void> {
    try {
      for await (const segment of stream.segments) {
        // Most segments resolve synchronously (no `await` point at all); only a final mic
        // segment under active verification returns a pending promise. Awaiting unconditionally
        // would add a microtask hop to every segment even on that fast, common path.
        const pending = this.deliver(owner, meeting, source, segment)
        if (pending !== undefined) await pending
      }
    } catch (error) {
      meeting.failure ??= error instanceof Error ? error.message : String(error)
      if (meeting.info.phase === 'recording') {
        void this.stopMeeting(owner, meeting, 'error', error instanceof Error ? error.message : String(error))
      }
    }
  }

  /**
   * Whether `meeting` has already ended; re-read fresh, since `meeting.info` is reassigned by other in-flight
   * work (TS cannot see that across an `await`).
   */
  private isMeetingClosed(meeting: LiveMeeting): boolean {
    return meeting.abort.signal.aborted || meeting.info.phase === 'stopped'
  }

  /**
   * Deliver one segment. Synchronous for a partial, a diarized "others" segment, and a mic
   * segment with no active verification; returns a pending promise only for a final mic segment
   * that must wait on {@link MicVerification.speakerFor}.
   */
  private deliver(owner: OwnedSession, meeting: LiveMeeting, source: MeetingSource, segment: AsrSegment): void | Promise<void> {
    if (this.isMeetingClosed(meeting)) return
    if (!segment.final) {
      const speaker = source === 'mic' && meeting.micVerification !== undefined
        ? 'unknown'
        : this.diarizedSpeaker(meeting, source, segment.speaker)
      const partial: MeetingPartial = { source, speaker, text: segment.text }
      meeting.partials.set(source, partial)
      this.broadcast(owner, { type: 'partial', partial })
      return
    }
    if (source === 'mic' && meeting.micVerification !== undefined) {
      return this.deliverVerifiedMic(owner, meeting, meeting.micVerification, segment)
    }
    this.appendFinal(owner, meeting, source, this.diarizedSpeaker(meeting, source, segment.speaker), segment)
  }

  private async deliverVerifiedMic(
    owner: OwnedSession, meeting: LiveMeeting, verification: MicVerification, segment: AsrSegment,
  ): Promise<void> {
    const speaker = await verification.speakerFor(segment.startMs, segment.endMs, segment.text)
    // Re-check after the await: the meeting may have stopped while verification was in flight.
    if (this.isMeetingClosed(meeting)) return
    this.appendFinal(owner, meeting, 'mic', speaker, segment)
  }

  private appendFinal(owner: OwnedSession, meeting: LiveMeeting, source: MeetingSource, speaker: string, segment: AsrSegment): void {
    owner.agent.session.append('meeting/segment', {
      meetingId: meeting.info.id, source, speaker, text: segment.text, startMs: segment.startMs, endMs: segment.endMs,
    })
    meeting.liveSegments.push({ speaker, text: segment.text, startMs: segment.startMs, endMs: segment.endMs })
    meeting.partials.delete(source)
    meeting.info = { ...meeting.info, segments: meeting.info.segments + 1 }
    this.broadcast(owner, { type: 'partial', partial: { source, speaker, text: '' } })
    this.broadcast(owner, { type: 'state', info: meeting.info })
  }

  /** Diarization label for the "others" channel; a voice never seen before earns the next `S<n>`. */
  private diarizedSpeaker(meeting: LiveMeeting, source: MeetingSource, raw: string | undefined): string {
    const key = source + ':' + (raw ?? '')
    let label = meeting.speakers.get(key)
    if (label === undefined) {
      label = `S${String(meeting.speakers.size + 1)}`
      meeting.speakers.set(key, label)
    }
    return label
  }

  private stopMeeting(owner: OwnedSession, meeting: LiveMeeting, reason: 'user' | 'error' | 'session-closed', error?: string): Promise<MeetingInfo> {
    if (meeting.stopping !== undefined) return meeting.stopping
    meeting.info = { ...meeting.info, phase: 'stopping' }
    this.broadcast(owner, { type: 'state', info: meeting.info })
    this.uplink?.closeMeeting(meeting.info.id)
    meeting.stopping = (async () => {
      if (reason === 'user') {
        await Promise.all(meeting.channels.map(async (channel) => {
          try { await channel.stream.end() }
          catch (failure) {
            meeting.failure ??= failure instanceof Error ? failure.message : String(failure)
            meeting.abort.abort(failure)
          }
        }))
        await Promise.all(meeting.channels.map(channel => channel.pump))
        if (meeting.failure !== undefined) { reason = 'error'; error = meeting.failure }
      } else {
        meeting.abort.abort(new Error(`meeting stopped: ${reason}`))
        await Promise.all(meeting.channels.map(channel => channel.pump))
      }
      meeting.abort.abort(new Error('meeting stopped'))
      if (meeting.windowTimer !== undefined) clearInterval(meeting.windowTimer)
      if (meeting.correctionTimer !== undefined) clearInterval(meeting.correctionTimer)
      await meeting.windowJob
      let recordingPath: string | undefined
      if (meeting.recorder !== undefined) {
        try {
          recordingPath = await meeting.recorder.finalize()
        } catch (failure) {
          error ??= `Recording could not be saved (${String(failure)})`
        }
      }
      owner.agent.session.append('meeting/stop', {
        meetingId: meeting.info.id, reason, segments: meeting.info.segments, ...error === undefined ? {} : { error },
      })
      meeting.partials.clear()
      meeting.info = { ...meeting.info, phase: 'stopped', stopReason: reason, ...error === undefined ? {} : { error } }
      this.broadcast(owner, { type: 'state', info: meeting.info })
      if (reason !== 'session-closed') this.finishAssistantMeeting(owner.agent, meeting.info.id)
      let preparation: Promise<unknown> | undefined
      if (this.config.correction.enabled && reason !== 'session-closed' && meeting.liveSegments.length > 0) {
        // Correcting the rest keeps the earlier passes; re-transcribing the whole recording would replace them.
        preparation = (meeting.correction.job ?? Promise.resolve()).catch(() => undefined).then(() => {
          this.correctLive(owner, meeting, true)
          return meeting.correction.job
        })
      } else if (!this.config.correction.enabled && this.config.autoRefine && reason !== 'session-closed' && recordingPath !== undefined && meeting.refineProvider !== null) {
        this.beginRefine(owner, { meetingId: meeting.info.id, path: recordingPath, sources: meeting.info.sources, preferred: meeting.info.provider, ...meeting.refineProvider === undefined ? {} : { chosen: meeting.refineProvider }, ...meeting.info.language === undefined ? {} : { language: meeting.info.language } })
        preparation = owner.refining
      }
      if (reason !== 'session-closed') this.startSummary(owner, meeting.info.id, preparation)
      return meeting.info
    })()
    return meeting.stopping
  }

  private finishAssistantMeeting(agent: Agent, meetingId: MeetingId): void {
    void this.assistant?.finishMeeting(agent, meetingId).catch((error: unknown) => {
      this.ctx.logger.warn('Meeting assistant finalization failed', error)
    })
  }

  private broadcast(owner: OwnedSession, frame: Omit<Extract<MeetingFrame, { type: 'partial' }>, 'sequence'> | Omit<Extract<MeetingFrame, { type: 'state' }>, 'sequence'>): void {
    const sequence = ++owner.sequence
    for (const follower of owner.followers) follower.push({ ...frame, sequence })
  }
}

/** Meeting recording service plugin. */
export default MeetingController
