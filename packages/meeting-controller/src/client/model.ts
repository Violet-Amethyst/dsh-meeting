/** React-free per-Session meeting state: the reconnecting follow stream, start/stop, and the audio uplinks. */
import { createSnapshotStore, type SnapshotStore } from '@deepseek-ai/dsh-client-store'
import type { ClientRemote, RemoteStream } from '@deepseek-ai/dsh-api-gateway/client'
import { RemoteError, remoteErrorOf, type RemoteResult } from '@deepseek-ai/dsh-typert-protocol'
import type {} from '@deepseek-ai/dsh-api-meeting-controller/remote'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { MeetingEnvironment, MeetingFrame, MeetingId, MeetingInfo, MeetingPartial, MeetingRecordingInfo, MeetingRefineRequest, MeetingSource, MeetingStartRequest, MeetingVocabularySaveRequest, MeetingVocabularyTerm } from '../types.ts'
import { AudioUplinkSocket, audioUplinkUrl, type AudioUplinkPhase } from './uplink.ts'

/** The generated meeting namespace's browser-facing operations. */
export type MeetingRemote = Pick<ClientRemote['meeting'],
  'environment' | 'start' | 'stop' | 'follow' | 'enrollVoice' | 'voiceEnrolled' | 'recordings'>

/** Download route the Host registers for saved recordings; spelled here so the client bundle carries no Host import. */
export const MEETING_RECORDING_PATH = '/api/meeting.recording'

/** Product error identifiers translated by the meeting UI. */
export type MeetingViewIssue = 'followEnded' | 'invalidFrame' | 'alreadyActive' | 'providerFailed' | 'unavailable'

declare module '@deepseek-ai/dsh-typert-protocol' {
  interface RemoteErrorDetailsMap {
    /** Client meeting failure preserved through the Remote stream supervisor. */
    'meeting/view': { readonly issue: MeetingViewIssue }
  }
}

class MeetingViewError extends RemoteError<'meeting/view'> {
  constructor(issue: MeetingViewIssue, message: string = issue) { super('meeting/view', message, { issue }) }
}

/** Observable state of one Session's meeting surface. */
export interface MeetingViewState {
  /** `idle` before any meeting; `starting`/`stopping` while a Remote call is in flight; the rest mirror the Host phase. */
  readonly phase: 'idle' | 'starting' | 'recording' | 'stopping' | 'stopped' | 'failed'
  /** Whether the follow stream currently delivers Host state. */
  readonly connected: boolean
  readonly environment?: MeetingEnvironment | undefined
  readonly info?: MeetingInfo | undefined
  readonly partials: readonly MeetingPartial[]
  /** Uplink socket state per source while recording. */
  readonly uplinks: Readonly<Partial<Record<MeetingSource, AudioUplinkPhase>>>
  readonly error?: string | undefined
  readonly issue?: MeetingViewIssue | undefined
}

/** Bounds the owning service supplies. */
export interface MeetingViewOptions {
  /** Page origin the uplink connects to. */
  readonly origin: string
  /** Unsent uplink bytes tolerated before frames are dropped. */
  readonly maxUplinkBufferedBytes: number
  /** Milliseconds before a dropped uplink is reopened while still recording. */
  readonly uplinkRetryMs: number
  /** Socket factory; tests supply a fake. */
  readonly connect?: (url: string) => WebSocket
}

/** A view survives DOM unmount; the meeting only ends on explicit stop or Session disposal. */
export class MeetingView {
  /** Observable meeting state for this Session. */
  readonly state: SnapshotStore<MeetingViewState> = createSnapshotStore<MeetingViewState>({ phase: 'idle', connected: false, partials: [], uplinks: {} })
  private readonly lifetime = new AbortController()
  private stream: RemoteStream<MeetingFrame> | undefined
  private readonly uplinks = new Map<MeetingSource, AudioUplinkSocket>()
  private readonly retries = new Map<MeetingSource, ReturnType<typeof setTimeout>>()
  private mounted = 0
  private readonly detaching = new Set<Promise<void>>()

  /**
   * @param sessionId - Session owning the meeting.
   * @param remote - typed meeting Remote operations.
   * @param gateway - reconnecting stream factory.
   * @param options - origin and uplink bounds.
   */
  constructor(
    private readonly sessionId: SessionId,
    private readonly remote: MeetingRemote,
    private readonly gateway: Pick<ClientRemote, '$stream'>,
    private readonly options: MeetingViewOptions,
  ) {}

  /**
   * Attach one DOM occupant; the first attachment opens the follow stream.
   * @returns a detach callback; the last detachment closes the stream but not the meeting.
   */
  mount(): () => void {
    this.mounted += 1
    if (this.mounted === 1) this.connect()
    let detached = false
    return () => {
      if (detached) return
      detached = true
      this.mounted -= 1
      if (this.mounted === 0) this.detach()
    }
  }

  /**
   * Load providers and defaults; failures are reported in `error`.
   * @returns after the environment settles.
   */
  async loadEnvironment(): Promise<void> {
    try {
      const environment = valueOf(await this.remote.environment())
      this.patch({ environment })
    } catch (error) {
      this.fail(error)
    }
  }

  /**
   * Enroll (or re-enroll) the harness user's voice for mic-channel verification. Not part of the
   * recording state machine — the caller owns its own enrollment status, the same way credential
   * status is owned by the panel that reads it.
   * @param providerId - registered voiceprint provider id, from `MeetingEnvironment.voiceprintProviderId`.
   * @param clip - reference clip, mono 16 kHz signed 16-bit little-endian PCM, base64-encoded.
   * @throws when the Host rejects the enrollment (no voiceprint seam, unregistered provider, or a transport failure).
   */
  async enrollVoice(providerId: string, clip: string): Promise<void> {
    valueOf(await this.remote.enrollVoice({ providerId, clip }))
  }

  /**
   * @returns whether `enrollVoice` has succeeded at least once on this deployment.
   * @throws on a transport failure.
   */
  async voiceEnrolled(): Promise<boolean> {
    return valueOf(await this.remote.voiceEnrolled())
  }

  /**
   * @returns this Session's saved recordings, oldest first; the caller owns any list it renders.
   * @throws on a transport failure.
   */
  async recordings(): Promise<MeetingRecordingInfo[]> {
    return valueOf(await this.remote.recordings(this.sessionId))
  }

  /** @returns the meeting vocabulary, newest change first; rejects on a transport or storage failure. */
  async vocabulary(): Promise<MeetingVocabularyTerm[]> {
    return valueOf(await this.vocabularyRemote().listVocabulary())
  }

  /** @param request - spelling, misrecognitions and status. @returns after the term is stored; rejects on failure. */
  async saveVocabularyTerm(request: MeetingVocabularySaveRequest): Promise<void> {
    valueOf(await this.vocabularyRemote().saveVocabularyTerm(request))
  }

  /** @param term - any spelling of a stored term. @returns after it is removed; rejects on failure. */
  async deleteVocabularyTerm(term: string): Promise<void> {
    valueOf(await this.vocabularyRemote().deleteVocabularyTerm(term))
  }

  /** The vocabulary methods the plugin adds to the generated face. */
  private vocabularyRemote(): typeof this.remote & {
    listVocabulary(): Promise<RemoteResult<MeetingVocabularyTerm[]>>
    saveVocabularyTerm(request: MeetingVocabularySaveRequest): Promise<RemoteResult<void>>
    deleteVocabularyTerm(term: string): Promise<RemoteResult<void>>
  } {
    return this.remote as typeof this.remote & {
      listVocabulary(): Promise<RemoteResult<MeetingVocabularyTerm[]>>
      saveVocabularyTerm(request: MeetingVocabularySaveRequest): Promise<RemoteResult<void>>
      deleteVocabularyTerm(term: string): Promise<RemoteResult<void>>
    }
  }

  /**
   * @param meetingId - a saved recording of this Session.
   * @returns the same-origin URL that downloads its WAV through the authenticated `/api` route.
   */
  recordingUrl(meetingId: MeetingId): string {
    const url = new URL(MEETING_RECORDING_PATH, this.options.origin)
    url.searchParams.set('sessionId', this.sessionId)
    url.searchParams.set('meetingId', meetingId)
    return url.href
  }

  /**
   * Start a meeting and open one uplink per enabled source.
   * @param request - provider, language, and sources.
   * @returns after the Host accepted or refused the meeting.
   */
  async start(request: MeetingStartRequest): Promise<void> {
    const current = this.state.getSnapshot()
    if (current.phase === 'starting' || current.phase === 'recording' || current.phase === 'stopping') return
    this.patch({ phase: 'starting', error: undefined, issue: undefined, partials: [] })
    try {
      const info = valueOf(await this.remote.start(this.sessionId, request, this.lifetime.signal))
      if (this.lifetime.signal.aborted) return
      this.patch({ info, phase: 'recording' })
      for (const source of ['mic', 'others'] as const) if (request.sources[source]) this.openUplink(source)
    } catch (error) {
      this.fail(error)
    }
  }

  /**
   * Stop the recording meeting and close its uplinks.
   * @returns after the Host logged the stop or refused.
   */
  async stop(): Promise<void> {
    const info = this.state.getSnapshot().info
    if (info === undefined || this.state.getSnapshot().phase !== 'recording') return
    this.patch({ phase: 'stopping' })
    this.closeUplinks()
    try {
      const stopped = valueOf(await this.remote.stop(this.sessionId, info.id))
      this.patch({ info: stopped, phase: 'stopped', partials: [] })
    } catch (error) {
      this.fail(error)
    }
  }

  /**
   * Ask the Host to re-transcribe a stopped meeting's saved recording; the outcome arrives as logged events.
   * @param meetingId - the meeting to re-transcribe; omitted means the meeting this view just stopped.
   * @param provider - whole-file provider id to try first; omission uses the Host's default.
   * @returns after the Host accepted the job or refused it; a refusal is reported in state.
   */
  async refine(meetingId?: string, provider?: string): Promise<void> {
    const info = this.state.getSnapshot().info
    const id = meetingId ?? (this.state.getSnapshot().phase === 'stopped' ? info?.id : undefined)
    if (id === undefined) return
    const remote = this.remote as typeof this.remote & { refineMeeting(id: SessionId, request: MeetingRefineRequest): Promise<RemoteResult<void>> }
    try {
      valueOf(await remote.refineMeeting(this.sessionId, { meetingId: id, ...provider === undefined ? {} : { provider } }))
    } catch (error) {
      this.fail(error)
    }
  }

  /** Reopen the follow stream after a reported disconnection; a no-op while nothing is mounted. */
  reconnect(): void {
    if (this.mounted > 0) this.connect()
  }

  /**
   * Send one captured frame to its source's uplink; frames without an open uplink are dropped.
   * @param source - which capture produced the frame.
   * @param pcm16 - mono 16 kHz PCM16 samples.
   */
  send(source: MeetingSource, pcm16: ArrayBuffer): void {
    this.uplinks.get(source)?.send(pcm16)
  }

  /**
   * Stop Client work on plugin unload without stopping the Host meeting.
   * @returns after the follow stream closed.
   */
  async dispose(): Promise<void> {
    this.mounted = 0
    this.lifetime.abort()
    this.closeUplinks()
    this.detach()
    await Promise.all(this.detaching)
  }

  private connect(): void {
    this.detach()
    const stream = this.gateway.$stream<MeetingFrame>({
      name: 'Meeting follow',
      open: signal => this.remote.follow(this.sessionId, signal),
      ended: () => new MeetingViewError('followEnded'),
      carrierFailed: () => { if (this.stream === stream) this.patch({ connected: false }) },
    })
    this.stream = stream
    void this.consume(stream)
  }

  private detach(): void {
    const previous = this.stream
    this.stream = undefined
    this.patch({ connected: false })
    if (previous === undefined) return
    const cleanup = previous.dispose().finally(() => { this.detaching.delete(cleanup) })
    this.detaching.add(cleanup)
  }

  private async consume(stream: RemoteStream<MeetingFrame>): Promise<void> {
    let cursor = { generation: 0, sequence: 0 }
    try {
      for await (const item of stream) {
        if (this.stream !== stream) return
        const frame = item.value
        if (cursor.generation !== item.generation) {
          if (frame.type !== 'snapshot') throw new MeetingViewError('invalidFrame', 'Meeting stream generation is missing its snapshot')
          item.accept()
          this.adopt(frame.info, frame.partials)
        } else if (frame.type === 'snapshot') {
          throw new MeetingViewError('invalidFrame', 'Unexpected meeting snapshot')
        } else if (frame.sequence <= cursor.sequence) {
          throw new MeetingViewError('invalidFrame', 'Meeting frame sequence went backwards')
        } else if (frame.type === 'partial') {
          const partials = this.state.getSnapshot().partials.filter(partial => partial.source !== frame.partial.source)
          this.patch({ partials: frame.partial.text === '' ? partials : [...partials, frame.partial] })
        } else {
          this.adopt(frame.info, frame.info.phase === 'stopped' ? [] : this.state.getSnapshot().partials)
        }
        cursor = { generation: item.generation, sequence: frame.sequence }
        this.patch({ connected: true })
      }
    } catch (error) {
      if (this.stream === stream) this.fail(error)
    }
  }

  /** A terminal Host frame settles stop immediately; delayed non-terminal frames cannot reopen it. */
  private adopt(info: MeetingInfo | null, partials: readonly MeetingPartial[]): void {
    const current = this.state.getSnapshot()
    if (info === null) {
      this.patch({ partials, ...current.phase === 'starting' ? {} : { info: undefined, phase: current.info === undefined ? 'idle' : current.phase } })
      return
    }
    if (current.phase === 'starting' && current.info?.id === info.id) return
    if (current.info?.id === info.id && current.info.phase === 'stopped' && info.phase !== 'stopped') return
    const phase = info.phase === 'stopped' ? 'stopped' : current.phase === 'starting' || current.phase === 'stopping' ? current.phase : info.phase
    this.patch({ info, partials, phase })
    if (info.phase === 'stopped') {
      this.closeUplinks()
      if (info.error !== undefined) this.patch({ phase: 'failed', error: info.error })
    }
  }

  private openUplink(source: MeetingSource): void {
    const info = this.state.getSnapshot().info
    if (info === undefined || this.lifetime.signal.aborted) return
    this.uplinks.get(source)?.close()
    const socket = new AudioUplinkSocket(audioUplinkUrl(this.options.origin, { sessionId: this.sessionId, meetingId: info.id, source }), {
      sessionId: this.sessionId, meetingId: info.id, source, maxBufferedBytes: this.options.maxUplinkBufferedBytes,
      onPhase: (phase, reason) => {
        if (this.uplinks.get(source) !== socket) return
        this.patch({ uplinks: { ...this.state.getSnapshot().uplinks, [source]: phase } })
        if (phase === 'closed' && reason !== 'capture stopped' && this.state.getSnapshot().phase === 'recording') {
          this.retries.set(source, setTimeout(() => { this.retries.delete(source); this.openUplink(source) }, this.options.uplinkRetryMs))
        }
      },
    }, this.options.connect)
    this.uplinks.set(source, socket)
    this.patch({ uplinks: { ...this.state.getSnapshot().uplinks, [source]: 'connecting' } })
  }

  private closeUplinks(): void {
    for (const timer of this.retries.values()) clearTimeout(timer)
    this.retries.clear()
    for (const socket of this.uplinks.values()) socket.close()
    this.uplinks.clear()
    this.patch({ uplinks: {} })
  }

  private patch(patch: Partial<MeetingViewState>): void {
    this.state.set({ ...this.state.getSnapshot(), ...patch })
  }

  private fail(error: unknown): void {
    const failure = remoteErrorOf(error)
    const issue: MeetingViewIssue | undefined = failure?.code === 'meeting/active'
      ? 'alreadyActive'
      : failure?.code === 'meeting/provider-failed'
        ? 'providerFailed'
        : failure?.code === 'meeting/unavailable'
          ? 'unavailable'
          : failure?.code === 'meeting/view' ? (failure.details as { issue: MeetingViewIssue }).issue : undefined
    this.closeUplinks()
    this.patch({
      phase: 'failed',
      error: error instanceof Error ? error.message : String(error),
      ...issue === undefined ? {} : { issue },
    })
  }
}

function valueOf<T>(result: RemoteResult<T>): T {
  if (!result.ok) throw result.error
  return result.value
}
