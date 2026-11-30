/** Client meeting model service: one reconnecting view per Session plus the audio uplinks it owns. */
import { Service, type Context } from '@deepseek-ai/cordis'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { ClientRemote } from '@deepseek-ai/dsh-api-gateway/client'
import type { RemoteResult } from '@deepseek-ai/dsh-typert-protocol'
import type {} from '@deepseek-ai/dsh-api-gateway/client'
import type { MeetingVocabularySaveRequest, MeetingVocabularyTerm } from '../types.ts'
import { MeetingView } from './model.ts'
import { AssistantView } from './assistant.ts'

export type { MeetingView, MeetingViewState, MeetingViewIssue, MeetingViewOptions, MeetingRemote } from './model.ts'
export { MEETING_RECORDING_PATH } from './model.ts'
export { AudioUplinkSocket, audioUplinkUrl, type AudioUplinkPhase } from './uplink.ts'

declare module '@deepseek-ai/cordis' {
  interface Context {
    /** React-free meeting views keyed by Session. */
    meetings: ClientMeetings
  }
}

/** Unsent uplink bytes tolerated before frames are dropped: one second of 16 kHz PCM16. */
const MAX_UPLINK_BUFFERED_BYTES = 32_000
/** Delay before reopening an uplink the Host dropped while the meeting still records. */
const UPLINK_RETRY_MS = 1_000

/** The Host vocabulary shared by all meetings, including when no Session is open. */
type VocabularyRemote = {
  listVocabulary(): Promise<RemoteResult<readonly MeetingVocabularyTerm[]>>
  saveVocabularyTerm(request: MeetingVocabularySaveRequest): Promise<RemoteResult<void>>
  deleteVocabularyTerm(term: string): Promise<RemoteResult<void>>
}

/** Session lookup for meeting views and their disposal with the plugin. */
export class ClientMeetings extends Service {
  private readonly views = new Map<SessionId, MeetingView>()
  private readonly assistants = new Map<SessionId, AssistantView>()

  /**
   * @param ctx - Client root Context with Gateway and meeting Remote namespace.
   * @param remote - generated meeting namespace.
   */
  constructor(ctx: Context, private readonly remote: ClientRemote['meeting']) {
    super(ctx, 'meetings')
    ctx.effect(() => async () => {
      const disposing = [...this.views.values()].map(view => view.dispose())
      disposing.push(...[...this.assistants.values()].map(view => view.dispose()))
      this.assistants.clear()
      this.views.clear()
      await Promise.all(disposing)
    }, 'meeting-controller.client.views')
  }

  /**
   * Return the stable view for one Session.
   * @param sessionId - Session whose meetings the view follows.
   * @returns its observable state and meeting commands.
   */
  view(sessionId: SessionId): MeetingView {
    let view = this.views.get(sessionId)
    if (view === undefined) {
      const location = (globalThis as { location?: { origin?: string } }).location
      view = new MeetingView(sessionId, this.remote, this.ctx.remote, {
        origin: location?.origin !== undefined && location.origin !== 'null' ? location.origin : 'http://localhost',
        maxUplinkBufferedBytes: MAX_UPLINK_BUFFERED_BYTES,
        uplinkRetryMs: UPLINK_RETRY_MS,
      })
      this.views.set(sessionId, view)
    }
    return view
  }

  /**
   * Create the working directory a new meeting Session should run in, before that Session exists.
   * @returns the absolute directory under the Host's meetings root.
   * @throws when the Host cannot create it.
   */
  async createMeetingDirectory(): Promise<string> {
    const result = await this.remote.createMeetingDirectory()
    if (!result.ok) throw result.error
    return result.value
  }

  /**
   * Delete a finished meeting.
   * @param sessionId - the meeting Session.
   * @returns after its files moved to the trash.
   * @throws when the Host refuses, for example while the meeting records.
   */
  async deleteMeeting(sessionId: string): Promise<void> {
    const result = await (this.remote as typeof this.remote & { deleteMeeting(sessionId: string): Promise<{ ok: true } | { ok: false; error: Error }> }).deleteMeeting(sessionId)
    if (!result.ok) throw result.error
  }

  /**
   * @returns the Session ids of every deleted meeting.
   * @throws when the Host cannot read the trash.
   */
  async deletedMeetings(): Promise<string[]> {
    const result = await (this.remote as typeof this.remote & { deletedMeetings(): Promise<{ ok: true; value: string[] } | { ok: false; error: Error }> }).deletedMeetings()
    if (!result.ok) throw result.error
    return result.value
  }

  /** @returns the shared vocabulary, newest change first. */
  async listVocabulary(): Promise<readonly MeetingVocabularyTerm[]> {
    const result = await this.vocabularyRemote().listVocabulary()
    if (!result.ok) throw result.error
    return result.value
  }

  /** @param request - spelling, misrecognitions and status. */
  async saveVocabularyTerm(request: MeetingVocabularySaveRequest): Promise<void> {
    const result = await this.vocabularyRemote().saveVocabularyTerm(request)
    if (!result.ok) throw result.error
  }

  /** @param term - spelling of the stored term to remove. */
  async deleteVocabularyTerm(term: string): Promise<void> {
    const result = await this.vocabularyRemote().deleteVocabularyTerm(term)
    if (!result.ok) throw result.error
  }

  private vocabularyRemote(): VocabularyRemote {
    return this.remote as typeof this.remote & VocabularyRemote
  }

  /**
   * Resolve one shared assistant model for all Session viewers.
   * @param sessionId - owner of the shared background.
   * @returns its private assistant model.
   */
  assistant(sessionId: SessionId): AssistantView {
    let view = this.assistants.get(sessionId)
    if (!view) { view = new AssistantView(sessionId, this.remote, this.ctx.remote); this.assistants.set(sessionId, view) }
    return view
  }
}

/** Required services: the typed Gateway and the mounted meeting namespace. */
export const inject = ['remote', 'remote.meeting']

/**
 * Register the meeting model service on the Client root.
 * @param ctx - Client root Context.
 */
export function apply(ctx: Context): void {
  new ClientMeetings(ctx, ctx.remote.meeting)
}
