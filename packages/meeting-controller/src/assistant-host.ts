/** Session-owned assistant lifecycle and durable/private output publication. */
import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import { ReasoningEffortId } from '@deepseek-ai/dsh-llm'
import type {} from '@deepseek-ai/dsh-settings'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { RemoteStreamFollower } from '../../../support/stream-follower.ts'
import { randomUUID } from '@deepseek-ai/dsh-util-crypto'
import { AssistantRuntime, type AssistantPolicy } from './assistant-runtime.ts'
import { assistantModel, conversationModel, type AssistantLlmPolicy } from './assistant-llm.ts'
import { assistantProjection } from './assistant-projection.ts'
import type { AssistantModelSelection, AssistantProjectionState, AssistantSnapshot } from './assistant-data.ts'

/** Configured inference, source and output bounds. */
export interface AssistantHostPolicy extends AssistantPolicy, AssistantLlmPolicy {
  /** Maximum recent Chat and final-speech characters retained for Note updates. */
  readonly maxSourceChars: number
  /** Maximum settled and live private answers included in a viewer snapshot. */
  readonly maxAnswers: number
  /** Maximum queued snapshot bytes per viewer before its stream fails. */
  readonly maxBufferedBytes: number
}

interface Owner {
  runtime: AssistantRuntime
  state: AssistantSnapshot
  followers: Set<RemoteStreamFollower<AssistantSnapshot>>
  agent: Agent
  active: number
  disposed: boolean
  closing?: Promise<void>
}

/** Inference ownership stays separate from recording ownership and survives tab changes. */
export class AssistantHost {
  private readonly owners = new Map<string, Owner>()
  private defaultModel: () => AssistantModelSelection | undefined = () => undefined
  constructor(private readonly ctx: Context, private readonly policy: AssistantHostPolicy) {
    ctx.sessionProjections.register(assistantProjection(policy.maxSourceChars, policy.maxAnswers))
    ctx.inject(['settings'], (scope) => {
      const schema: z<{ defaultModel?: AssistantModelSelection | undefined }> = z.object({
        defaultModel: z.union([
          z.object({ provider: z.string().required(), model: z.string().required(), reasoningEffort: z.string() }),
          z.const(undefined),
        ]),
      })
      scope.settings.installSection(ctx, 'meeting-assistant', schema, {}, {
        setSource: (current) => { this.defaultModel = () => current().defaultModel },
        onChange: () => { for (const owner of this.owners.values()) this.publishModel(owner) },
      })
    })
    ctx.on('session/event', (session, event) => {
      const owner = this.owners.get(session.id)
      if (!owner || owner.disposed) return
      if (event.type === 'model/selection' || event.type === 'request/header') this.publishModel(owner)
      if (['user/message', 'assistant/message', 'tool/result'].includes(event.type)) queueMicrotask(() => {
        if (owner.disposed) return
        const context = ctx.sessionProjections.stateOf(session, 'meetingAssistant')
        owner.state = { ...owner.state, contextSources: context?.evidence?.length ?? 0, replyPreferences: context?.replyPreferences }
        for (const follower of owner.followers) follower.push(owner.state)
      })
      if (event.type === 'meeting/segment') owner.runtime.accept({ ...event.data, seq: event.seq })
      if (event.type === 'turn/end' && owner.followers.size > 0 && owner.state.mode === 'observe') owner.runtime.refreshNote()
    })
    ctx.effect(() => async () => { await Promise.all([...this.owners.values()].map(owner => this.close(owner))); this.owners.clear() }, 'meeting-assistant.owners')
  }

  /**
   * Resolve the single runtime for explicit mode and Note commands.
   * @param agent - Session owner.
   * @returns the authoritative assistant runtime.
   */
  runtime(agent: Agent): AssistantRuntime { return this.owner(agent).runtime }

  /**
   * Attach a viewer without acquiring recording ownership.
   * @param agent - Session owner.
   * @param active - permits inference while the stream lives.
   * @param signal - carrier cancellation.
   * @returns complete private snapshots.
   */
  follow(agent: Agent, active: boolean, signal: AbortSignal): AsyncIterable<AssistantSnapshot> {
    const owner = this.owner(agent)
    const follower = new RemoteStreamFollower<AssistantSnapshot>(this.policy.maxBufferedBytes, 'Assistant follower is slow; reconnect')
    owner.followers.add(follower)
    if (active) { owner.active++; owner.runtime.setActive(true) }
    follower.push(owner.state)
    return { async *[Symbol.asyncIterator]() {
      try { yield* follower.read(signal) }
      finally {
        owner.followers.delete(follower)
        if (active && !owner.disposed && --owner.active === 0) owner.runtime.setActive(false)
        // Closing a viewer never ends audio capture.
      }
    } }
  }

  private owner(agent: Agent): Owner {
    const known = this.owners.get(agent.id)
    if (known) return known
    const read = (): AssistantProjectionState => {
      const state = this.ctx.sessionProjections.stateOf(agent.session, 'meetingAssistant')
      if (!state) throw new Error('Assistant projection is unavailable')
      return state
    }
    const initial = read()
    const runId = randomUUID()
    const owner: Owner = {
      runtime: undefined as unknown as AssistantRuntime,
      state: { note: initial.note, mode: initial.mode, answers: initial.answers, error: null, model: initial.model ?? null,
        contextSources: initial.evidence?.length ?? 0,
        replyPreferences: initial.replyPreferences,
        defaultModel: this.defaultModel() ?? conversationModel(this.ctx, agent) },
      agent,
      followers: new Set(), active: 0, disposed: false,
    }
    const model = assistantModel(this.ctx, agent, read, this.policy, () => this.defaultModel())
    owner.runtime = new AssistantRuntime(initial.note, this.policy, model, (update) => {
      if (owner.disposed) return
      if (update.type === 'note') {
        agent.session.append('meeting-assistant/note', update.note)
        owner.state = { ...owner.state, note: update.note, error: null }
      } else if (update.type === 'mode') {
        agent.session.append('meeting-assistant/mode', { mode: update.mode, noteVersion: update.noteVersion })
        owner.state = { ...owner.state, mode: update.mode }
      } else if (update.type === 'answer') {
        const id = `${runId}:${update.generation}`
        const existing = owner.state.answers.find(answer => answer.id === id)
        const answer = {
          id, meetingId: update.meetingId, sourceTurnIds: update.sourceTurnIds,
          createdAt: existing?.createdAt ?? Date.now(), text: update.text,
          question: update.question, status: update.status, noteVersion: update.noteVersion,
        }
        if (update.status !== 'pending') agent.session.append('meeting-assistant/answer', answer)
        const answers = existing ? owner.state.answers.map(item => item.id === id ? answer : item) : [...owner.state.answers, answer]
        owner.state = { ...owner.state, answers: answers.slice(-this.policy.maxAnswers), error: null }
      } else if (update.type === 'note-status') owner.state = { ...owner.state, noteUpdating: update.updating }
      else owner.state = { ...owner.state, error: update.message }
      for (const follower of owner.followers) follower.push(owner.state)
    }, initial.mode)
    this.owners.set(agent.id, owner)
    agent.ctx.effect(() => async () => { await this.close(owner); this.owners.delete(agent.id) }, 'meeting-assistant.session')
    return owner
  }

  /**
   * Validate and persist an independent model choice without changing Chat or its global default.
   * @param agent - owning Session.
   * @param selection - complete auxiliary choice, or null to reset to its default.
   */
  async selectModel(agent: Agent, selection: AssistantModelSelection | null): Promise<void> {
    const owner = this.owner(agent)
    let selected = selection
    if (selection !== null) {
      const llm = this.ctx.get('llm')
      if (!llm) throw new Error('Assistant model service is not available')
      const resolved = await llm.resolveCallConfig({ provider: selection.provider, model: selection.model,
        ...selection.reasoningEffort === undefined ? {} : { reasoningEffort: ReasoningEffortId(selection.reasoningEffort) } })
      selected = { provider: resolved.provider, model: resolved.model,
        ...resolved.reasoningEffort === undefined ? {} : { reasoningEffort: resolved.reasoningEffort } }
    }
    agent.session.append('meeting-assistant/model', { selection: selected })
    owner.state = { ...owner.state, model: selected, error: null }
    this.publishModel(owner)
  }

  private publishModel(owner: Owner): void {
    owner.state = { ...owner.state, defaultModel: this.defaultModel() ?? conversationModel(this.ctx, owner.agent) }
    for (const follower of owner.followers) follower.push(owner.state)
  }

  private close(owner: Owner): Promise<void> {
    if (owner.closing) return owner.closing
    owner.disposed = true
    for (const follower of owner.followers) follower.finish()
    owner.followers.clear()
    owner.closing = owner.runtime.dispose()
    return owner.closing
  }
}
