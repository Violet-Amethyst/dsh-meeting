import test from 'node:test'
import assert from 'node:assert/strict'
import { assistantModel } from '../../packages/meeting-controller/src/assistant-llm.ts'
import { AssistantRuntime, type AssistantModel, type AssistantUpdate } from '../../packages/meeting-controller/src/assistant-runtime.ts'
import { DEFAULT_SPEECH_MERGE_GAP_MS } from '../../packages/meeting-controller/src/speech-turns.ts'
import type { MeetingId } from '../../packages/meeting-controller/src/types.ts'

const policy = { requestTimeoutMs: 1000, maxInputChars: 100000, maxOutputChars: 20000, maxOutputTokens: 1800, maxTechnicalOutputTokens: 4000, trackReasoningEffort: 'off', escalationReasoningEffort: 'high', answerReasoningEffort: 'off' }
const note = { text: '', version: 0, coveredSeq: -1 }

function modelWith(outputs: string[], selected = { provider: 'deepseek', model: 'flash', reasoningEffort: 'high' }) {
  const requests: any[] = []
  const logged: any[] = []
  const ctx: any = { get: () => ({ stream: async function* (input: any) {
    requests.push(input)
    yield { type: 'text-delta', text: outputs.shift() ?? '' }
    yield { type: 'finish', reason: { kind: 'stop' } }
  } }) }
  const agent: any = { id: 'test', session: { append: (type: string, data: any) => logged.push({ type, data }) } }
  const state: any = { note, mode: 'instant', answers: [], error: null, sourceText: '', sourceSeq: -1, model: selected }
  return { model: assistantModel(ctx, agent, () => state, policy), requests, logged }
}

async function drain(stream: AsyncIterable<string>) { let text = ''; for await (const chunk of stream) text += chunk; return text }

test('tracking runs with the configured effort, not the selected model effort, and returns the question type', async () => {
  const { model, requests, logged } = modelWith(['```json\n{"action":"answer","question":"How does the effect close it?","type":"technical"}\n```'])
  const decision = await model.track([], '', new AbortController().signal)
  assert.deepEqual(decision, { action: 'answer', question: 'How does the effect close it?', kind: 'technical' })
  assert.equal(requests[0].reasoningEffort, 'off')
  assert.equal(logged[0].data.reasoningEffort, 'off')
  assert.match(requests[0].system, /"type":"technical"\|"general"/)
})

test('an untyped tracker answer is treated as a general question', async () => {
  const { model } = modelWith(['{"action":"answer","question":"Who pays?"}'])
  assert.deepEqual(await model.track([], '', new AbortController().signal), { action: 'answer', question: 'Who pays?', kind: 'general' })
})

test('escalated tracking uses the stronger configured effort', async () => {
  const { model, requests } = modelWith(['{"action":"silent"}'])
  await model.track([], 'Old?', new AbortController().signal, true)
  assert.equal(requests[0].reasoningEffort, 'high')
})

test('technical answers use the code format and the larger output budget; general answers stay spoken', async () => {
  const { model, requests } = modelWith(['**Say:** It listens.', 'We answer from records.'])
  await drain(model.answer(note, 'How does the effect close it?', [], new AbortController().signal, 'technical'))
  await drain(model.answer(note, 'Who pays?', [], new AbortController().signal, 'general'))
  assert.match(requests[0].system, /Put `From: <file path>` on the line directly above the block/)
  assert.equal(requests[0].maxTokens, 4000)
  assert.equal(requests[0].reasoningEffort, 'off')
  assert.match(requests[1].system, /Speak AS the user in first person/)
  assert.equal(requests[1].maxTokens, 1800)
  assert.equal(requests[1].reasoningEffort, 'off')
})

test('inherit uses the selected model effort; Note updates keep inheriting it', async () => {
  const { model, requests } = modelWith(['updated note'])
  await model.summarize({ text: '', version: 0, coveredSeq: -1 }, new AbortController().signal, true)
  assert.equal(requests[0].reasoningEffort, 'high')
})

function runtimeWith(track: AssistantModel['track']) {
  const updates: AssistantUpdate[] = []
  const answered: string[] = []
  let done!: () => void
  const finished = new Promise<void>(resolve => { done = resolve })
  const runtime = new AssistantRuntime(note,
    { mergeGapMs: 0, maxTurnMs: 30000, maxTurnChars: 6000, recentTurns: 8, observeIntervalMs: 300000, trackDelayMs: 0, maxAnswerChars: 20000 },
    { summarize: async n => ({ text: n.text, coveredSeq: n.coveredSeq }), track,
      answer: async function* (_n, question, _t, _s, kind) { answered.push(`${kind}:${question}`); yield 'ok' } },
    update => { updates.push(update); if (update.type === 'answer' && update.status === 'complete') done() }, 'instant')
  runtime.setActive(true)
  const say = (seq: number, text: string) => runtime.accept({ seq, meetingId: 'm' as any, source: 'mic', speaker: 'S2', text, startMs: seq * 10000, endMs: seq * 10000 + 5000 })
  return { runtime, updates, answered, finished, say }
}

test('a tracker that echoes the prior question is re-checked with escalation and the new question is answered', async () => {
  const calls: boolean[] = []
  const { runtime, answered, finished, say } = runtimeWith(async (turns, prior, _signal, escalate = false) => {
    calls.push(escalate)
    if (turns.length === 1) return { action: 'answer', question: 'First?', kind: 'general' }
    return escalate ? { action: 'answer', question: 'Second?', kind: 'technical' } : { action: 'answer', question: prior, kind: 'general' }
  })
  say(1, 'First question?')
  await new Promise(resolve => setTimeout(resolve, 20))
  say(2, 'A different, longer question about the code?')
  await new Promise(resolve => setTimeout(resolve, 20))
  await finished
  await runtime.dispose()
  assert.deepEqual(calls, [false, false, true])
  assert.deepEqual(answered, ['general:First?', 'technical:Second?'])
})

test('a confirmed repeat after escalation stays silent', async () => {
  const calls: boolean[] = []
  const { runtime, answered, say } = runtimeWith(async (_turns, prior, _signal, escalate = false) => {
    calls.push(escalate)
    return prior === '' ? { action: 'answer', question: 'First?', kind: 'general' } : escalate ? { action: 'silent' } : { action: 'answer', question: prior, kind: 'general' }
  })
  say(1, 'First question?')
  await new Promise(resolve => setTimeout(resolve, 20))
  say(2, 'Just a statement about our mornings.')
  await new Promise(resolve => setTimeout(resolve, 20))
  await runtime.dispose()
  assert.deepEqual(calls, [false, false, true])
  assert.deepEqual(answered, ['general:First?'])
})

test('starting Instant during a meeting catches up on that meeting’s fragmented question', async () => {
  const calls: Parameters<AssistantModel['track']>[] = []
  const { runtime, answered } = runtimeWith(async (...call) => {
    calls.push(call)
    return { action: 'answer', question: 'Does the discount start next month and apply next year?', kind: 'general' }
  })
  try {
    runtime.setMode('observe')
    const previous = 'previous' as MeetingId
    const current = 'current' as MeetingId
    runtime.beginMeeting(previous)
    runtime.accept({ seq: 1, meetingId: previous, source: 'mic', speaker: 'S2', text: 'Previous recording?', startMs: 0, endMs: 100 })
    await runtime.finishMeeting(previous)
    runtime.beginMeeting(current)
    runtime.accept({ seq: 2, meetingId: current, source: 'mic', speaker: 'S2', text: 'Does the discount start next month, and', startMs: 0, endMs: 2500 })
    runtime.accept({ seq: 3, meetingId: current, source: 'mic', speaker: 'S2', text: 'does it also apply next year?', startMs: 2500, endMs: 4500 })
    runtime.setMode('instant')
    await runtime.finishMeeting(current)
    assert.equal(calls.length, 1)
    assert.deepEqual(calls[0][0].map(turn => turn.text), ['Does the discount start next month, and does it also apply next year?'])
    assert.equal(calls[0][4], -1)
    assert.deepEqual(answered, ['general:Does the discount start next month and apply next year?'])
  } finally {
    await runtime.dispose()
  }
})

test('the classifier settles while later speech arrives, then catches up in speech order', async () => {
  const calls: Parameters<AssistantModel['track']>[] = []
  const started = Promise.withResolvers<void>()
  const first = Promise.withResolvers<void>()
  const runtime = new AssistantRuntime(note, {
    mergeGapMs: DEFAULT_SPEECH_MERGE_GAP_MS, maxTurnMs: 30000, maxTurnChars: 6000, recentTurns: 12,
    observeIntervalMs: 300000, trackDelayMs: 0, maxAnswerChars: 20000,
  }, {
    summarize: async n => ({ text: n.text, coveredSeq: n.coveredSeq }),
    track: async (...call) => {
      calls.push(call)
      if (calls.length === 1) {
        started.resolve()
        await first.promise
      }
      return { action: 'silent' }
    },
    answer: async function* () { yield 'unexpected answer' },
  }, () => {}, 'instant')
  const meetingId = 'current' as MeetingId
  runtime.beginMeeting(meetingId)
  runtime.setActive(true)
  try {
    runtime.accept({ seq: 1, meetingId, source: 'mic', speaker: 'S2', text: 'Do we start next month, and', startMs: 0, endMs: 2500 })
    await started.promise
    runtime.accept({ seq: 2, meetingId, source: 'mic', speaker: 'S3', text: 'Right.', startMs: 13000, endMs: 14000 })
    runtime.accept({ seq: 3, meetingId, source: 'mic', speaker: 'S2', text: 'what happens next year?', startMs: 10200, endMs: 12200 })
    assert.equal(calls[0][2].aborted, false)
    first.resolve()
    await runtime.finishMeeting(meetingId)
    assert.equal(calls.length, 2)
    assert.deepEqual(calls[1][0].map(turn => turn.sourceSegmentIds), [[1, 3], [2]])
    assert.equal(calls[1][4], 1)
  } finally {
    first.resolve()
    await runtime.dispose()
  }
})
