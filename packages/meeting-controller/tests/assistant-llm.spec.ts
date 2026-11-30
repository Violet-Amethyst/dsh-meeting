/** Auxiliary requests use the existing model route and record exact input before dispatch. */
import { expect, it, vi } from 'vitest'
import type { Context } from '@deepseek-ai/cordis'
import { ReasoningEffortId } from '@deepseek-ai/dsh-llm'
import type { ModelSelectionProjectionState } from '@deepseek-ai/dsh-api-session-controller/types'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { assistantModel } from '../src/assistant-llm.ts'
import { defaultReplyPreferences } from '../src/assistant-preferences.ts'
import type { AssistantModelSelection, AssistantProjectionState } from '../src/assistant-data.ts'

const note = { text: 'Project Alpha ships in October.', version: 1, coveredSeq: 1, pinned: false }
const policy = {
  requestTimeoutMs: 1000, maxInputChars: 10000, maxOutputTokens: 500, maxOutputChars: 2000,
  maxTechnicalOutputTokens: 4000, trackReasoningEffort: 'inherit', escalationReasoningEffort: 'high', answerReasoningEffort: 'inherit',
}

function fixture(output: string, reason = 'stop', effort?: string, assistantDefault?: AssistantModelSelection) {
  const append = vi.fn<(type: string, data: { input: string }) => void>()
  const calls: Record<string, unknown>[] = []
  const stream = async function* (options: Record<string, unknown>) {
    expect(append).toHaveBeenCalled()
    calls.push(options)
    yield { type: 'text-delta', text: output }
    yield { type: 'finish', reason: { kind: reason } }
  }
  const selection: {
    pending: ModelSelectionProjectionState['pending']
    lastUsed: ModelSelectionProjectionState['lastUsed']
  } = { pending: null, lastUsed: null }
  const defaultSelection = { provider: 'configured-provider', model: 'configured-model', ...(effort === undefined ? {} : { reasoningEffort: ReasoningEffortId(effort) }) }
  const ctx = {
    get: (name: string) => name === 'llm' ? { stream } : { currentSelection: () => defaultSelection }, sessionProjections: { stateOf: () => selection },
    agentDefaultModel: { currentSelection: () => defaultSelection },
  } as unknown as Context
  const agent = { id: 'session', options: { provider: 'configured-provider', model: 'configured-model', ...(effort === undefined ? {} : { reasoningEffort: ReasoningEffortId(effort) }) }, session: { append } } as unknown as Agent
  const state: AssistantProjectionState = {
    note, mode: 'observe', answers: [], error: null,
    sourceText: 'User background: Budget is fixed.', sourceSeq: 5,
  }
  return { model: assistantModel(ctx, agent, () => state, policy, () => assistantDefault), append, calls, state, selection }
}

it('summarizes committed chat sources through the selected model and logs before sending', async () => {
  const { model, append, calls } = fixture('Alpha: October delivery; fixed budget.')
  expect(await model.summarize(note, new AbortController().signal)).toEqual({ text: 'Alpha: October delivery; fixed budget.', coveredSeq: 5 })
  expect(calls[0]).toMatchObject({ provider: 'configured-provider', model: 'configured-model', maxTokens: 500 })
  expect(append.mock.calls[0]?.[0]).toBe('meeting-assistant/request')
  expect(JSON.parse(append.mock.calls[0]?.[1].input ?? '')).toEqual({ note: note.text, recentDiscussion: 'User background: Budget is fixed.', conversation: '', projectSources: [] })
})

it('skips a summarizer call when no new source exists', async () => {
  const { model, append, state } = fixture('unused')
  const covered = { ...note, coveredSeq: state.sourceSeq }
  expect(await model.summarize(covered, new AbortController().signal)).toEqual({ text: note.text, coveredSeq: state.sourceSeq })
  expect(append).not.toHaveBeenCalled()
})

it('validates tracker JSON rather than treating malformed output as a question', async () => {
  const good = fixture('{"action":"answer","question":"What is the budget?"}')
  expect(await good.model.track([], '', new AbortController().signal)).toEqual({ action: 'answer', question: 'What is the budget?', kind: 'general' })
  const bad = fixture('Maybe answer this')
  await expect(bad.model.track([], '', new AbortController().signal)).rejects.toThrow()
})

it('streams advice with the frozen background and keeps the prompt separate from source data', async () => {
  const { model, append } = fixture('We plan to ship in October.')
  const chunks: string[] = []
  for await (const chunk of model.answer(note, 'When do we ship?', [], new AbortController().signal)) chunks.push(chunk)
  expect(chunks.join('')).toBe('We plan to ship in October.')
  expect(JSON.parse(append.mock.calls[0]?.[1].input ?? '')).toEqual({ background: note.text, question: 'When do we ship?', recentTurns: [], replyPreferences: defaultReplyPreferences, conversation: '', projectSources: [] })
})

it('rejects truncation and pre-aborted requests without silently completing advice', async () => {
  const truncated = fixture('Incomplete', 'length')
  await expect(truncated.model.summarize(note, new AbortController().signal)).rejects.toThrow('did not complete')
  const aborted = fixture('Unused')
  await expect(aborted.model.summarize(note, AbortSignal.abort())).rejects.toThrow()
  expect(aborted.append).not.toHaveBeenCalled()
})

it('passes the selected low reasoning effort to both auxiliary stages and logs it', async () => {
  const tracker = fixture('{"action":"answer","question":"Do you have a receipt?"}', 'stop', 'low')
  await tracker.model.track([], '', new AbortController().signal)
  expect(tracker.calls[0]).toMatchObject({ reasoningEffort: 'low' })
  expect(tracker.append.mock.calls[0]?.[1]).toMatchObject({ reasoningEffort: 'low' })
  const answer = fixture('Yes, I have the receipt.', 'stop', 'off')
  for await (const _chunk of answer.model.answer(note, 'Do you have a receipt?', [], new AbortController().signal)) { /* Drain the stream. */ }
  expect(answer.calls[0]).toMatchObject({ reasoningEffort: 'off' })
  expect(answer.calls[0]?.system).toContain('Do not respond with a counter-question')
  expect(answer.calls[0]?.system).toContain('Speak AS the user in first person')
  expect(answer.calls[0]?.system).toContain('match the language of the question the caller asked')
  expect(answer.calls[0]?.system).toContain('no "you should"')
})

it('follows live menu switches, restores the last used model, and clears inherited reasoning', async () => {
  const { model, calls, selection } = fixture('Reply', 'stop', 'max')
  selection.lastUsed = { provider: 'deepseek', model: 'old-model', reasoningEffort: 'max' }
  selection.pending = { provider: 'xai', model: 'grok-4.3', reasoningEffort: 'off' }
  await model.summarize(note, new AbortController().signal)
  expect(calls[0]).toMatchObject({ provider: 'xai', model: 'grok-4.3', reasoningEffort: 'off' })
  selection.pending = { provider: 'xai', model: 'grok-4.7' }
  await model.summarize(note, new AbortController().signal)
  expect(calls[1]).toMatchObject({ provider: 'xai', model: 'grok-4.7' })
  expect(calls[1]).not.toHaveProperty('reasoningEffort')
  selection.lastUsed = { provider: 'xai', model: 'grok-4.3', reasoningEffort: 'off' }
  selection.pending = null
  await model.summarize(note, new AbortController().signal)
  expect(calls[2]).toMatchObject({ provider: 'xai', model: 'grok-4.3', reasoningEffort: 'off' })
})

it('keeps the auxiliary default and explicit override independent from Chat and allows resetting', async () => {
  const defaultModel = { provider: 'xai', model: 'grok-4.3', reasoningEffort: 'off' }
  const { model, calls, state, selection } = fixture('Reply', 'stop', 'max', defaultModel)
  selection.pending = { provider: 'deepseek', model: 'chat-model', reasoningEffort: 'max' }
  await model.summarize(note, new AbortController().signal)
  expect(calls[0]).toMatchObject(defaultModel)
  const overridden = { provider: 'xai', model: 'grok-4.7', reasoningEffort: 'low' }
  Object.assign(state, { model: overridden })
  await model.summarize(note, new AbortController().signal)
  expect(calls[1]).toMatchObject(overridden)
  Object.assign(state, { model: null })
  await model.summarize(note, new AbortController().signal)
  expect(calls[2]).toMatchObject(defaultModel)
  expect(selection.pending).toEqual({ provider: 'deepseek', model: 'chat-model', reasoningEffort: 'max' })
})


it('explicit regeneration calls the model even when sources have already been summarized', async () => {
  const { model, append, state } = fixture('New summary')
  const covered = { ...note, coveredSeq: state.sourceSeq, pinned: true }
  expect(await model.summarize(covered, new AbortController().signal, true)).toEqual({ text: 'New summary', coveredSeq: state.sourceSeq })
  expect(append).toHaveBeenCalledTimes(1)
})
