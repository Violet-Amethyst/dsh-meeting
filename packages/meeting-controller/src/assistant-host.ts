/** Session-owned assistant lifecycle and durable/private output publication. */
import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import { ReasoningEffortId } from '@deepseek-ai/dsh-llm'
import type {} from '@deepseek-ai/dsh-settings'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { RemoteStreamFollower } from '../../../support/stream-follower.ts'
import { randomUUID } from '@deepseek-ai/dsh-util-crypto'
import { AssistantRuntime, type AssistantPolicy } from './assistant-runtime.ts'
import { assistantModel, conversationModel, instantFlashModel, type AssistantLlmPolicy } from './assistant-llm.ts'
import { assistantProjection } from './assistant-projection.ts'
import type { AssistantModelSelection, AssistantProjectionState, AssistantSnapshot } from './assistant-data.ts'
import type { MeetingId } from './types.ts'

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
  activeViewers: number
  meetingId?: MeetingId
  disposed: boolean
  closing?: Promise<void>
}

/** Inference ownership stays separate from recording ownership and survives tab changes. */
export class AssistantHost {
  private readonly owners = new Map<string, Owner>()
  private defaultModel: () => AssistantModelSelection | undefined = () => undefined
  private flashLookup: Promise<AssistantModelSelection> | undefined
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
      if (owner.state.mode === 'observe' && (event.type === 'model/selection' || event.type === 'request/header')) this.publishModel(owner)
      if (['user/message', 'assistant/message', 'tool/result'].includes(event.type)) queueMicrotask(() => {
        if (owner.disposed) return
        const context = ctx.sessionProjections.stateOf(session, 'meetingAssistant')
        owner.state = { ...owner.state, contextSources: context?.evidence?.length ?? 0, replyPreferences: context?.replyPreferences }
        for (const follower of owner.followers) follower.push(owner.state)
      })
      if (event.type === 'meeting/segment') owner.runtime.accept({ ...event.data, seq: event.seq })
      if (event.type === 'turn/end' && (owner.meetingId !== undefined || owner.followers.size > 0) && owner.state.mode === 'observe') {
        owner.runtime.refreshNote()
      }
    })
    ctx.effect(() => async () => { await Promise.all([...this.owners.values()].map(owner => this.close(owner))); this.owners.clear() }, 'meeting-assistant.owners')
  }

  /**
   * Resolve the single runtime for explicit mode and Note commands.
   * @param agent - Session owner.
   * @returns the authoritative assistant runtime.
   */
  runtime(agent: Agent): AssistantRuntime { return this.owner(agent).runtime }

  /** Give the active meeting its own inference lifetime, independent of any viewer. */
  beginMeeting(agent: Agent, meetingId: MeetingId): void {
    const owner = this.owner(agent)
    owner.runtime.beginMeeting(meetingId)
    owner.meetingId = meetingId
    owner.runtime.setActive(true)
  }

  /** Settle the last speech and release the meeting's inference lifetime. */
  async finishMeeting(agent: Agent, meetingId: MeetingId): Promise<void> {
    const owner = this.owners.get(agent.id)
    if (!owner || owner.disposed || owner.meetingId !== meetingId) return
    try {
      await owner.runtime.finishMeeting(meetingId)
    } finally {
      if (!owner.disposed && owner.meetingId === meetingId) {
        delete owner.meetingId
        owner.runtime.setActive(owner.activeViewers > 0)
      }
    }
  }

  /**
   * Attach a viewer without acquiring recording ownership.
   * @param agent - Session owner.
   * @param active - permits assistance outside a recording while the stream lives.
   * @param signal - carrier cancellation.
   * @returns complete private snapshots.
   */
  follow(agent: Agent, active: boolean, signal: AbortSignal): AsyncIterable<AssistantSnapshot> {
    const owner = this.owner(agent)
    const maxBufferedBytes = this.policy.maxBufferedBytes
    return { async *[Symbol.asyncIterator]() {
      if (signal.aborted || owner.disposed) return
      const follower = new RemoteStreamFollower<AssistantSnapshot>(maxBufferedBytes, 'Assistant follower is slow; reconnect')
      owner.followers.add(follower)
      if (active) { owner.activeViewers++; owner.runtime.setActive(true) }
      follower.push(owner.state)
      try { yield* follower.read(signal) }
      finally {
        owner.followers.delete(follower)
        if (active && !owner.disposed && --owner.activeViewers === 0 && owner.meetingId === undefined) {
          owner.runtime.setActive(false)
        }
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
    const defaultModel = this.modelForDisplay(agent, initial.mode)
    const owner: Owner = {
      runtime: undefined as unknown as AssistantRuntime,
      state: { note: initial.note, mode: initial.mode, answers: initial.answers, error: null, model: initial.model ?? null,
        contextSources: initial.evidence?.length ?? 0,
        replyPreferences: initial.replyPreferences,
        ...defaultModel === undefined ? {} : { defaultModel } },
      agent,
      followers: new Set(), activeViewers: 0, disposed: false,
    }
    const model = assistantModel(this.ctx, agent, read, this.policy, mode =>
      this.defaultModel() ?? (mode === 'instant' ? this.resolveFlash(owner) : undefined))
    owner.runtime = new AssistantRuntime(initial.note, this.policy, model, (update) => {
      if (owner.disposed) return
      if (update.type === 'note') {
        agent.session.append('meeting-assistant/note', update.note)
        owner.state = { ...owner.state, note: update.note, error: null }
      } else if (update.type === 'mode') {
        agent.session.append('meeting-assistant/mode', { mode: update.mode, noteVersion: update.noteVersion })
        owner.state = { ...owner.state, mode: update.mode }
        this.publishModel(owner)
        return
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
    if (initial.mode === 'instant' && defaultModel === undefined && !initial.model) {
      void this.resolveFlash(owner).catch(() => {})
    }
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
    const defaultModel = this.modelForDisplay(owner.agent, owner.state.mode)
    this.publishDefault(owner, defaultModel)
    if (owner.state.mode === 'instant' && defaultModel === undefined && !owner.state.model) {
      void this.resolveFlash(owner).catch(() => {})
    }
  }

  private publishDefault(owner: Owner, defaultModel: AssistantModelSelection | undefined): void {
    const { defaultModel: _previous, ...state } = owner.state
    owner.state = { ...state, ...defaultModel === undefined ? {} : { defaultModel } }
    for (const follower of owner.followers) follower.push(owner.state)
  }

  private modelForDisplay(agent: Agent, mode: AssistantSnapshot['mode']): AssistantModelSelection | undefined {
    try { return this.defaultModel() ?? (mode === 'observe' ? conversationModel(this.ctx, agent) : undefined) }
    catch { return undefined /* Inference surfaces routing errors when a model is needed. */ }
  }

  private async resolveFlash(owner: Owner): Promise<AssistantModelSelection> {
    const route = await (this.flashLookup ??= instantFlashModel(this.ctx).finally(() => { this.flashLookup = undefined }))
    const configured = this.defaultModel()
    if (!owner.disposed && owner.state.mode === 'instant' && configured === undefined) {
      const shown = owner.state.defaultModel
      if (shown?.provider !== route.provider || shown.model !== route.model || shown.reasoningEffort !== route.reasoningEffort) {
        this.publishDefault(owner, route)
      }
    }
    return configured ?? route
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
