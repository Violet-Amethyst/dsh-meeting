/** Frozen-note races and bounded question scheduling with controllable model completions. */
import { afterEach, expect, it, vi } from 'vitest'
import { AssistantRuntime, type AssistantModel, type AssistantPolicy, type AssistantUpdate } from '../src/assistant-runtime.ts'
import { AssistantTurnAssembler, type AssistantSegment } from '../src/assistant-turns.ts'
import type { MeetingId } from '../src/types.ts'

const policy: AssistantPolicy = {
  mergeGapMs: 800, maxTurnMs: 30_000, maxTurnChars: 5000, recentTurns: 8,
  observeIntervalMs: 300_000, trackDelayMs: 200, maxAnswerChars: 1000,
}
const segment = (seq: number, speaker = 'S1', text = `question ${seq}`): AssistantSegment => ({
  seq, meetingId: 'm1' as MeetingId, source: speaker === 'me' ? 'mic' : 'others', speaker,
  text, startMs: seq * 100, endMs: seq * 100 + 50,
})
const runtimes: AssistantRuntime[] = []
afterEach(async () => {
  await Promise.all(runtimes.splice(0).map(runtime => runtime.dispose()))
  vi.useRealTimers()
})

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => { resolve = done })
  return { promise, resolve }
}

function bench(overrides: Partial<AssistantModel> = {}) {
  vi.useFakeTimers()
  const updates: AssistantUpdate[] = []
  const model: AssistantModel = {
    summarize: vi.fn(async () => ({ text: 'updated background', coveredSeq: 10 })),
    track: vi.fn<AssistantModel['track']>(async () => ({ action: 'answer', question: 'What is the plan?', kind: 'general' })),
    answer: vi.fn(async function* () { yield 'Use '; yield 'the existing plan.' }),
    ...overrides,
  }
  const runtime = new AssistantRuntime({ text: 'project background', version: 1, coveredSeq: 0, pinned: false }, policy, model, event => updates.push(event))
  runtimes.push(runtime)
  return { runtime, updates, model }
}

it('groups nearby final segments but separates speakers, channels, meetings and long turns', () => {
  const turns = new AssistantTurnAssembler({ ...policy, recentTurns: 3, maxTurnChars: 25 })
  const first = turns.accept(segment(1))!
  const second = turns.accept(segment(2))!
  expect(second.id).toBe(first.id)
  expect(second.sourceSegmentIds).toEqual([1, 2])
  expect(second.revision).toBe(2)
  expect(first.text).toBe('question 1')
  expect(turns.accept(segment(2))).toBeUndefined()
  expect(turns.accept(segment(3))!.id).not.toBe(first.id)
  expect(turns.accept(segment(4, 'me'))!.identity).toBe('me')
  expect(turns.accept(segment(5, 'unknown'))!.identity).toBe('unknown')
  expect(turns.snapshot()).toHaveLength(3)
  expect(turns.accept({ ...segment(6), meetingId: 'm2' as MeetingId })!.meetingId).toBe('m2')
  expect(turns.accept({ ...segment(7), startMs: 50_000, endMs: 50_500 })!.revision).toBe(1)
  expect(turns.accept(segment(8, 'S1', ' '))).toBeUndefined()
})

it('locks the committed Note immediately and rejects a late summarizer even if it ignores cancellation', async () => {
  const result = deferred<{ text: string; coveredSeq: number }>()
  const { runtime, model } = bench({ summarize: vi.fn(() => result.promise) })
  runtime.refreshNote()
  runtime.setMode('instant')
  runtime.refreshNote()
  result.resolve({ text: 'too late', coveredSeq: 10 })
  await vi.advanceTimersByTimeAsync(0)
  expect(runtime.background()).toEqual({ text: 'project background', version: 1, coveredSeq: 0, pinned: false })
  expect(model.summarize).toHaveBeenCalledTimes(1)
})

it('updates only on the observation interval, freezes in instant, and resumes after returning', async () => {
  const { runtime, model } = bench()
  runtime.setActive(true)
  await vi.advanceTimersByTimeAsync(299_999)
  expect(model.summarize).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  expect(runtime.background().version).toBe(2)
  runtime.setMode('instant')
  await vi.advanceTimersByTimeAsync(600_000)
  expect(model.summarize).toHaveBeenCalledTimes(1)
  runtime.setMode('observe')
  await vi.advanceTimersByTimeAsync(300_000)
  expect(model.summarize).toHaveBeenCalledTimes(2)
  expect(runtime.background().version).toBe(2)
})

it('pins a saved background against the automatic Observe refresh until an explicit refresh unpins it', async () => {
  const { runtime, model } = bench()
  runtime.setActive(true)
  await vi.advanceTimersByTimeAsync(300_000)
  expect(model.summarize).toHaveBeenCalledTimes(1)
  expect(runtime.background().pinned).toBe(false)
  runtime.editNote('manual note')
  expect(runtime.background()).toMatchObject({ text: 'manual note', pinned: true })
  await vi.advanceTimersByTimeAsync(300_000)
  expect(model.summarize).toHaveBeenCalledTimes(1)
  expect(runtime.background().text).toBe('manual note')
  runtime.refreshNote(true)
  await vi.advanceTimersByTimeAsync(0)
  expect(model.summarize).toHaveBeenCalledTimes(2)
  expect(runtime.background()).toMatchObject({ text: 'updated background', pinned: false })
  await vi.advanceTimersByTimeAsync(300_000)
  expect(model.summarize).toHaveBeenCalledTimes(3)
})

it('coalesces final snippets, uses the frozen background, and suppresses equivalent question regeneration', async () => {
  const { runtime, model, updates } = bench()
  runtime.setMode('instant')
  runtime.setActive(true)
  runtime.accept(segment(1))
  runtime.accept(segment(2))
  await vi.advanceTimersByTimeAsync(200)
  expect(model.track).toHaveBeenCalledTimes(1)
  expect(model.answer).toHaveBeenCalledTimes(1)
  expect(updates.filter(update => update.type === 'answer').at(-1)).toMatchObject({
    status: 'complete', text: 'Use the existing plan.', noteVersion: 1,
  })
  runtime.accept(segment(3))
  await vi.advanceTimersByTimeAsync(200)
  expect(model.track).toHaveBeenCalledTimes(3)
  expect(model.answer).toHaveBeenCalledTimes(1)
})

it('does not replay historical questions on activation or answer microphone and unknown speech', async () => {
  const { runtime, model } = bench()
  runtime.accept(segment(1))
  runtime.setMode('instant')
  runtime.setActive(true)
  await vi.advanceTimersByTimeAsync(500)
  runtime.accept(segment(2, 'me'))
  runtime.accept(segment(3, 'unknown'))
  await vi.advanceTimersByTimeAsync(500)
  expect(model.track).not.toHaveBeenCalled()
})

it('does not publish late tracking after leaving Assist and preserves recording input', async () => {
  const result = deferred<{ action: 'answer'; question: string; kind: 'general' }>()
  const { runtime, model } = bench({ track: vi.fn(() => result.promise) })
  runtime.setMode('instant')
  runtime.setActive(true)
  runtime.accept(segment(1))
  await vi.advanceTimersByTimeAsync(200)
  runtime.setActive(false)
  runtime.accept(segment(2))
  result.resolve({ action: 'answer', question: 'late', kind: 'general' })
  await vi.advanceTimersByTimeAsync(0)
  expect(model.answer).not.toHaveBeenCalled()
})

it('marks old answers stale and never appends late tokens to a newer answer', async () => {
  const old = deferred<string>()
  let count = 0
  const { runtime, updates } = bench({
    track: async () => ({ action: 'answer', question: `question ${++count}`, kind: 'general' }),
    answer: async function* (_note, question) {
      if (question === 'question 1') { yield 'old'; yield await old.promise }
      else yield 'new answer'
    },
  })
  runtime.setMode('instant')
  runtime.setActive(true)
  runtime.accept(segment(1))
  await vi.advanceTimersByTimeAsync(200)
  runtime.accept(segment(2))
  await vi.advanceTimersByTimeAsync(200)
  old.resolve('late token')
  await vi.advanceTimersByTimeAsync(0)
  const answers = updates.filter(update => update.type === 'answer')
  expect(answers.some(update => update.text.includes('late token'))).toBe(false)
  expect(answers.find(update => update.generation === 2 && update.status === 'complete')?.text).toBe('new answer')
  expect(answers.at(-1)).toMatchObject({ generation: 1, status: 'stale' })
})

it('contains model errors without refusing later speech', async () => {
  const { runtime, updates } = bench({ track: async () => { throw new Error('provider unavailable') } })
  runtime.setMode('instant')
  runtime.setActive(true)
  runtime.accept(segment(1))
  await vi.advanceTimersByTimeAsync(200)
  expect(updates.at(-1)).toMatchObject({ type: 'error', operation: 'track' })
  expect(() =>{  runtime.accept(segment(2)) }).not.toThrow()
})

it('rejects stale summaries after manual edits and waits for owned requests on disposal', async () => {
  const pending = deferred<{ text: string; coveredSeq: number }>()
  const { runtime } = bench({ summarize: () => pending.promise })
  runtime.refreshNote()
  runtime.editNote('manual note')
  let closed = false
  const closing = runtime.dispose().then(() => { closed = true })
  await vi.advanceTimersByTimeAsync(0)
  expect(closed).toBe(false)
  pending.resolve({ text: 'outdated', coveredSeq: 1 })
  await closing
  expect(runtime.background().text).toBe('manual note')
  expect(() =>{  runtime.setActive(true) }).toThrow('disposed')
})


it('saves and explicitly regenerates in Instant while automatic updates remain paused', async () => {
  const { runtime, model } = bench()
  runtime.setMode('instant')
  runtime.setActive(true)
  runtime.editNote('My edited background')
  expect(runtime.background()).toMatchObject({ text: 'My edited background', pinned: true, version: 2 })
  runtime.refreshNote()
  expect(model.summarize).not.toHaveBeenCalled()
  runtime.refreshNote(true)
  await vi.advanceTimersByTimeAsync(0)
  expect(model.summarize).toHaveBeenCalledWith(expect.objectContaining({ pinned: true }), expect.any(AbortSignal), true)
  expect(runtime.background()).toMatchObject({ text: 'updated background', pinned: false, version: 3 })
  runtime.editNote('updated background')
  await vi.advanceTimersByTimeAsync(600_000)
  expect(runtime.background().pinned).toBe(true)
  expect(model.summarize).toHaveBeenCalledTimes(1)
})

it('explicit regeneration commits and unpins even when the generated text is unchanged', async () => {
  const { runtime } = bench({ summarize: async note => ({ text: note.text, coveredSeq: note.coveredSeq }) })
  runtime.editNote('Saved content')
  runtime.refreshNote(true)
  await vi.advanceTimersByTimeAsync(0)
  expect(runtime.background()).toMatchObject({ text: 'Saved content', pinned: false, version: 3 })
})


it('uses the saved Instant background for the next question even when its wording repeats', async () => {
  const { runtime, model, updates } = bench()
  runtime.setMode('instant')
  runtime.setActive(true)
  runtime.accept(segment(1))
  await vi.advanceTimersByTimeAsync(200)
  runtime.editNote('Revised facts')
  runtime.accept(segment(2))
  await vi.advanceTimersByTimeAsync(200)
  expect(model.answer).toHaveBeenCalledTimes(2)
  expect(updates.filter(update => update.type === 'answer').at(-1)).toMatchObject({ noteVersion: 2, status: 'complete' })
})
