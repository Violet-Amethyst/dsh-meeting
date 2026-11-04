/** Host publication joins final speech, two model calls, durable advice and unchanged transcript facts. */
import { expect, it, vi } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type { Session, SessionEvent } from '@deepseek-ai/dsh-session'
import { AssistantHost, type AssistantHostPolicy } from '../src/assistant-host.ts'
import { assistantProjection } from '../src/assistant-projection.ts'
import type { MeetingId } from '../src/types.ts'

const policy: AssistantHostPolicy = {
  mergeGapMs: 1000, maxTurnMs: 30000, maxTurnChars: 6000, recentTurns: 8,
  observeIntervalMs: 300000, trackDelayMs: 1, maxAnswerChars: 12000,
  requestTimeoutMs: 1000, maxInputChars: 100000, maxOutputTokens: 1800, maxOutputChars: 12000,
  maxSourceChars: 40000, maxAnswers: 100, maxBufferedBytes: 2000000,
}

it('publishes a streamed answer using the committed Note without writing AI text as speech', async () => {
  const ctx = new Context()
  const events: SessionEvent[] = []
  const projection = assistantProjection(policy.maxSourceChars, policy.maxAnswers)
  const read = () => events.reduce((state, event) => projection.apply(state, event), projection.init({} as never, 0 as never))
  ctx.provide('sessionProjections', { register: () => {}, stateOf: (_session: unknown, key: string) => key === 'modelSelection' ? { pending: { provider: 'xai', model: 'grok-4.3', reasoningEffort: 'off' }, lastUsed: null } : read() } as never)
  let calls = 0
  ctx.provide('llm', { resolveCallConfig: async (value: unknown) => value, stream: async function* (options: Record<string, unknown>) {
    expect(options).toMatchObject({ provider: 'xai', model: 'grok-4.3', reasoningEffort: 'off' })
    const request = events.at(-1)
    expect(request?.type).toBe('meeting-assistant/request')
    calls++
    if (calls === 1) yield { type: 'text-delta', text: '{"action":"answer","question":"When will Alpha ship?"}' }
    else {
      if (request?.type === 'meeting-assistant/request') expect(request.data.input).toContain('Alpha ships in October')
      yield { type: 'text-delta', text: 'We plan to ship ' }
      yield { type: 'text-delta', text: 'in October.' }
    }
    yield { type: 'finish', reason: { kind: 'stop' } }
  } } as never)
  const session = { id: 'assistant-session', append: (type: string, data: unknown) => {
    const event = { type, data, seq: events.length, time: Date.now() } as SessionEvent
    events.push(event)
    ctx.emit('session/event', session as unknown as Session, event)
    return event
  } }
  const agent = { id: session.id, session, ctx, options: { provider: 'fake', model: 'fake' } } as unknown as Agent
  const host = new AssistantHost(ctx, policy)
  const abort = new AbortController()
  const iterator = host.follow(agent, true, abort.signal)[Symbol.asyncIterator]()
  try {
    await iterator.next()
    host.runtime(agent).editNote('Alpha ships in October')
    host.runtime(agent).setMode('instant')
    session.append('meeting/segment', { meetingId: 'm1' as MeetingId, source: 'others', speaker: 'S1', text: 'When will Alpha ship?', startMs: 0, endMs: 1000 })
    await vi.waitFor(() =>{  expect(read().answers[0]?.status).toBe('complete') })
    expect(calls).toBe(2)
    expect(read().answers[0]).toMatchObject({ text: 'We plan to ship in October.', noteVersion: 1, sourceTurnIds: ['m1:2'] })
    expect(read().note.text).toBe('Alpha ships in October')
    expect(read().sourceText).not.toContain('We plan to ship')
    expect(events.filter(event => event.type === 'meeting/segment')).toHaveLength(1)
    host.runtime(agent).editNote('Updated manually in Instant')
    expect(read().note).toMatchObject({ text: 'Updated manually in Instant', pinned: true, version: 2 })
    expect(projection.stateSchema.parse(read())).toEqual(read())
    await host.selectModel(agent, { provider: 'xai', model: 'grok-4.7', reasoningEffort: 'low' })
    expect(read().model).toEqual({ provider: 'xai', model: 'grok-4.7', reasoningEffort: 'low' })
    expect(projection.stateSchema.parse(read()).model).toEqual(read().model)
    await host.selectModel(agent, null)
    expect(read().model).toBeNull()
    expect(events.filter(event => event.type === 'model/selection')).toHaveLength(0)
  } finally {
    abort.abort()
    await iterator.return?.()
    await ctx.fiber.dispose()
  }
})
