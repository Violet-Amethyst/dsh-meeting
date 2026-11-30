import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type { Session, SessionEvent } from '@deepseek-ai/dsh-session'
import { AssistantHost, type AssistantHostPolicy } from '../../packages/meeting-controller/src/assistant-host.ts'
import { assistantProjection } from '../../packages/meeting-controller/src/assistant-projection.ts'
import type { MeetingId } from '../../packages/meeting-controller/src/types.ts'

const policy: AssistantHostPolicy = {
  mergeGapMs: 12000, maxTurnMs: 30000, maxTurnChars: 6000, recentTurns: 12,
  observeIntervalMs: 300000, trackDelayMs: 60000, maxAnswerChars: 12000,
  requestTimeoutMs: 1000, maxInputChars: 100000, maxOutputTokens: 1800, maxOutputChars: 12000,
  maxTechnicalOutputTokens: 4000, trackReasoningEffort: 'off', escalationReasoningEffort: 'high', answerReasoningEffort: 'off',
  maxSourceChars: 40000, maxAnswers: 100, maxBufferedBytes: 2000000,
}

const meetingId = 'live-meeting' as MeetingId

function setup(t: TestContext, trackDelayMs = policy.trackDelayMs, models: Record<string, readonly string[]> = {
  'deepseek-official': ['deepseek-flash'],
}) {
  const events: SessionEvent[] = []
  const disposers: Array<() => Promise<void>> = []
  const answer = Promise.withResolvers<void>()
  const projection = assistantProjection(policy.maxSourceChars, policy.maxAnswers)
  const read = () => events.reduce((state, event) => projection.apply(state, event), projection.init({} as never, 0 as never))
  let onEvent: (session: Session, event: SessionEvent) => void
  const usedModel = { provider: 'fixture', model: 'test-model' }
  const operations: string[] = []
  const stream = async function* () {
    const request = events.at(-1)
    if (request?.type !== 'meeting-assistant/request') throw new Error('Model called without a meeting request')
    operations.push(request.data.operation)
    const outputs = {
      track: '{"action":"answer","question":"When does the review start?"}',
      answer: 'We start the review on Monday.',
      note: 'The review is scheduled for Monday.',
    }
    yield { type: 'text-delta', text: outputs[request.data.operation] }
    yield { type: 'finish', reason: { kind: 'stop' } }
  }
  const ctx = {
    sessionProjections: {
      register() {},
      stateOf: (_session: unknown, key: string) => key === 'modelSelection' ? { pending: usedModel } : read(),
    },
    get: (key: string) => key === 'llm' ? {
      stream,
      listProviders: () => Object.keys(models).map(id => ({ id })),
      listModels: async (id: string) => (models[id] ?? []).map(model => ({ id: model })),
      resolveCallConfig: async (request: unknown) => request,
    } : key === 'agentDefaultModel' ? { currentSelection: () => ({ provider: 'deepseek-official', model: 'deepseek-v4-pro' }) } : undefined,
    inject() {},
    on: (_name: string, listener: typeof onEvent) => { onEvent = listener },
    effect: (setup: () => () => Promise<void>) => { disposers.push(setup()) },
  } as unknown as Context
  const session = { id: 'test-session', append: (type: string, data: unknown) => {
    const event = { type, data, seq: events.length, time: Date.now() } as SessionEvent
    events.push(event)
    onEvent(session as unknown as Session, event)
    if (event.type === 'meeting-assistant/answer' && event.data.status === 'complete') answer.resolve()
    return event
  } }
  const agent = { id: session.id, session, ctx } as unknown as Agent
  const host = new AssistantHost(ctx, { ...policy, trackDelayMs })
  t.after(async () => { for (const dispose of disposers.reverse()) await dispose() })
  const speak = (text: string) => session.append('meeting/segment', {
    meetingId, source: 'others', speaker: 'S2', text, startMs: 0, endMs: 1000,
  })
  const routes = () => events.flatMap(event => event.type === 'meeting-assistant/request'
    ? [[event.data.operation, event.data.provider, event.data.model, event.data.reasoningEffort]] : [])
  return { host, agent, operations, routes, read, speak, answered: answer.promise }
}

test('a recording continues answering after the Assist tab is closed', { timeout: 2000 }, async (t) => {
  const { host, agent, operations, routes, read, speak, answered } = setup(t, 1)
  const viewer = host.follow(agent, true, new AbortController().signal)[Symbol.asyncIterator]()
  await viewer.next()
  host.beginMeeting(agent, meetingId)
  host.runtime(agent).setMode('instant')
  await viewer.return?.()
  speak('When does the review start?')

  await answered

  assert.deepEqual(operations, ['track', 'answer'])
  assert.deepEqual(routes(), [
    ['track', 'deepseek-official', 'deepseek-flash', 'off'],
    ['answer', 'deepseek-official', 'deepseek-flash', 'off'],
  ])
  assert.equal(read().answers[0]?.status, 'complete')
  assert.equal(read().answers[0]?.text, 'We start the review on Monday.')
  await host.finishMeeting(agent, meetingId)
})

test('stopping a recording settles a queued question with no viewer connected', async (t) => {
  const { host, agent, operations, read, speak } = setup(t)
  host.beginMeeting(agent, meetingId)
  host.runtime(agent).setMode('instant')
  speak('When does the review start?')

  await host.finishMeeting(agent, meetingId)

  assert.deepEqual(operations, ['track', 'answer'])
  assert.equal(read().answers[0]?.status, 'complete')
})

test('a recording with no connected Assist viewer still gets a final observation Note', async (t) => {
  const { host, agent, operations, routes, read, speak } = setup(t)
  host.beginMeeting(agent, meetingId)
  speak('The review starts on Monday.')

  await host.finishMeeting(agent, meetingId)

  assert.deepEqual(operations, ['note'])
  assert.deepEqual(routes(), [['note', 'fixture', 'test-model', undefined]])
  assert.equal(read().note.text, 'The review is scheduled for Monday.')
})

test('an explicit Assist model wins and resetting restores Flash on the available account route', async (t) => {
  const { host, agent, routes, speak } = setup(t, policy.trackDelayMs, {
    'deepseek-official': [],
    'deepseek-account': ['deepseek-flash'],
  })
  host.runtime(agent).setMode('instant')
  await host.selectModel(agent, { provider: 'fixture', model: 'selected-assist' })
  host.beginMeeting(agent, meetingId)
  speak('When does the review start?')
  await host.finishMeeting(agent, meetingId)

  await host.selectModel(agent, null)
  host.beginMeeting(agent, meetingId)
  speak('When does the review start?')
  await host.finishMeeting(agent, meetingId)

  assert.deepEqual(routes(), [
    ['track', 'fixture', 'selected-assist', 'off'],
    ['answer', 'fixture', 'selected-assist', 'off'],
    ['track', 'deepseek-account', 'deepseek-flash', 'off'],
    ['answer', 'deepseek-account', 'deepseek-flash', 'off'],
  ])
})

test('an unavailable Flash default does not send meeting speech through Chat', { timeout: 2000 }, async (t) => {
  const { host, agent, routes, speak } = setup(t, policy.trackDelayMs, {
    'deepseek-account': [],
    'deepseek-official': ['deepseek-v4-pro'],
  })
  host.runtime(agent).setMode('instant')
  const viewer = host.follow(agent, false, new AbortController().signal)[Symbol.asyncIterator]()
  await viewer.next()
  host.beginMeeting(agent, meetingId)
  speak('When does the review start?')
  await host.finishMeeting(agent, meetingId)
  assert.deepEqual(routes(), [])
  const result = await viewer.next()
  assert.match(result.value?.error ?? '', /DeepSeek Flash is unavailable/)
  await viewer.return?.()
})
