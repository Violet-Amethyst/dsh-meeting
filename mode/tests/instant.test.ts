import test from 'node:test'
import assert from 'node:assert/strict'
import { assistantModel } from '../../packages/meeting-controller/src/assistant-llm.ts'
import { AssistantRuntime, type AssistantModel, type AssistantUpdate } from '../../packages/meeting-controller/src/assistant-runtime.ts'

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
