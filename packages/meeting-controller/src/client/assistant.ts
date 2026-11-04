/** React-free shared assistant snapshots and separately scoped active-view streams. */
import { createSnapshotStore, type SnapshotStore } from '@deepseek-ai/dsh-client-store'
import type { ClientRemote, RemoteStream } from '@deepseek-ai/dsh-api-gateway/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { AssistantModelSelection, AssistantSnapshot } from '../assistant-data.ts'

/** One shared background per Session; each mounted Assist page independently grants active inference. */
export class AssistantView {
  /** Shared Host snapshot; UI consumers cannot independently mutate Note state. */
  readonly state: SnapshotStore<AssistantSnapshot> = createSnapshotStore<AssistantSnapshot>({ note: { text: '', version: 0, coveredSeq: -1, pinned: false }, mode: 'observe', answers: [], error: null })
  private readonly streams = new Set<RemoteStream<AssistantSnapshot>>()
  private readonly closing = new Set<Promise<void>>()
  private viewers = 0
  private activeViewers = 0
  private activeStream = false
  constructor(private readonly id: SessionId, private readonly remote: ClientRemote['meeting'], private readonly gateway: Pick<ClientRemote, '$stream'>) {}

  /**
   * Share one canonical stream across mounted viewers.
   * @param active - permits inference only for the Assist view.
   * @returns the idempotent viewer detach callback.
   */
  mount(active: boolean): () => void {
    this.viewers++
    if (active) this.activeViewers++
    this.reconcile()
    let detached = false
    return () => {
      if (detached) return
      detached = true
      this.viewers--
      if (active) this.activeViewers--
      this.reconcile()
    }
  }

  private reconcile(): void {
    const active = this.activeViewers > 0
    if (this.viewers > 0 && this.streams.size > 0 && this.activeStream === active) return
    for (const stream of this.streams) {
      this.streams.delete(stream)
      const done = stream.dispose().finally(() => this.closing.delete(done))
      this.closing.add(done)
    }
    if (this.viewers === 0) return
    this.activeStream = active
    const stream = this.gateway.$stream<AssistantSnapshot>({ name: 'Meeting assistant', open: signal => this.remote.followAssistant(this.id, active, signal), ended: () => new Error('Assistant stream ended'), carrierFailed: () => {} })
    this.streams.add(stream)
    void (async () => {
      try {
        for await (const item of stream) {
          if (!this.streams.has(stream)) return
          item.accept()
          this.state.set(item.value)
        }
      } catch (error) { if (this.streams.has(stream)) this.fail(error) }
    })()
  }

  /**
   * Request a mode change and report transport failures in state.
   * @param mode - shared server-side mode, not a local preference.
   */
  async setMode(mode: 'observe' | 'instant'): Promise<void> {
    try {
      const result = await this.remote.assistantMode(this.id, mode)
      if (!result.ok) this.fail(result.error.message)
    } catch (error) { this.fail(error) }
  }
  /**
   * Change only the auxiliary model and surface any Host refusal.
   * @param selection - model and effort, or null to use the assistance default.
   */
  async selectModel(selection: AssistantModelSelection | null): Promise<void> {
    try {
      const result = await this.remote.selectAssistantModel(this.id, selection)
      if (!result.ok) this.fail(result.error.message)
    } catch (error) { this.fail(error) }
  }
  /**
   * Save background or reject with the Host's refusal.
   * @param text - user-edited background.
   */
  async save(text: string): Promise<void> {
    const result = await this.remote.saveAssistantNote(this.id, text)
    if (!result.ok) throw new Error(result.error.message)
  }
  /** Request a background refresh from the Session's chat and meeting records. */
  async refresh(): Promise<void> {
    try {
      const result = await this.remote.refreshAssistantNote(this.id)
      if (!result.ok) this.fail(result.error.message)
    } catch (error) { this.fail(error) }
  }
  /** Inject a question into the real tracker and reply flow, without ASR or recording. */
  async testQuestion(text: string): Promise<void> {
    const remote = this.remote as typeof this.remote & { testAssistantQuestion(id: SessionId, text: string): Promise<{ ok: boolean; error?: { message: string } }> }
    const result = await remote.testAssistantQuestion(this.id, text)
    if (!result.ok) throw new Error(result.error?.message ?? 'Text test failed')
  }
  /** Close every viewer and wait for pending detachments. */
  async dispose(): Promise<void> {
    const streams = [...this.streams]
    this.streams.clear()
    await Promise.all([...streams.map(stream => stream.dispose()), ...this.closing])
  }
  private fail(error: unknown): void {
    this.state.set({ ...this.state.getSnapshot(), error: error instanceof Error ? error.message : String(error) })
  }
}
