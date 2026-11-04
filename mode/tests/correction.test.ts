import test from 'node:test'
import assert from 'node:assert/strict'
import { meetingProjection } from '../../packages/meeting-controller/src/projection.ts'
import { CORRECTION_SYSTEM, correctionPrompt, parseCorrection } from '../../packages/meeting-controller/src/correction.ts'
import { correctStretch, isNameLike, newCorrectionState, splitStretch } from '../../packages/meeting-controller/src/correction-runner.ts'
import { applyAliases, favouredVocabulary, mergeLearnedTerms, type VocabularyTermRecord } from '../../packages/meeting-controller/src/vocabulary.ts'
import { assemblyAiKeyterms } from '../../packages/asr/asr-assemblyai/src/provider.ts'

const policy = { confirmAfterMeetings: 2, confirmHighCertainty: true }
const line = (speaker: string, text: string, startMs: number) => ({ speaker, text, startMs, endMs: startMs + 900 })

test('a term recurring in a second meeting or learned with high certainty is confirmed; others stay candidates', () => {
  const store = new Map<string, VocabularyTermRecord>()
  const learn = (terms: any[], meeting: string) => { for (const [key, value] of mergeLearnedTerms(k => store.get(k), terms, meeting, policy, '2026-11-03T00:00:00Z')) store.set(key, value) }
  learn([{ term: 'Gingr', heardAs: ['jingle', 'Jingar'], certainty: 'medium' }, { term: 'MoeGo', heardAs: ['Mogo'], certainty: 'high' }], 'm1')
  assert.equal(store.get('gingr')?.status, 'candidate')
  assert.equal(store.get('moego')?.status, 'confirmed')
  learn([{ term: 'Gingr', heardAs: ['Jinggle'] }], 'm2')
  assert.equal(store.get('gingr')?.status, 'confirmed')
  assert.deepEqual(store.get('gingr')?.heardAs, ['jingle', 'Jingar', 'Jinggle'])
  learn([{ term: 'Gingr' }], 'm2')
  assert.deepEqual(store.get('gingr')?.meetings, ['m1', 'm2'])
})

test('a user spelling survives automatic learning and user terms are favoured first', () => {
  const store = new Map<string, VocabularyTermRecord>([['time to pet', { term: 'Time To Pet', heardAs: [], status: 'confirmed', source: 'user', meetings: [], updatedAt: '2026-01-01' }]])
  for (const [key, value] of mergeLearnedTerms(k => store.get(k), [{ term: 'time to pet', heardAs: ['Time2Pet'] }], 'm1', policy, '2026-11-03')) store.set(key, value)
  assert.equal(store.get('time to pet')?.term, 'Time To Pet')
  store.set('moego', { term: 'MoeGo', heardAs: [], status: 'confirmed', source: 'auto', meetings: ['a', 'b', 'c'], updatedAt: '2026-11-03' })
  store.set('rover', { term: 'Rover', heardAs: [], status: 'candidate', source: 'auto', meetings: ['a'], updatedAt: '2026-11-03' })
  assert.deepEqual(favouredVocabulary(store.values(), 10), ['Time To Pet', 'MoeGo'])
})

test('only name-like terms bias recognition or replace text, so everyday words are never rewritten', () => {
  assert.equal(isNameLike('stay'), false)
  assert.equal(isNameLike('MoeGo'), true)
  assert.equal(isNameLike('return on science'), true)
  assert.equal(isNameLike('INFO 732'), true)
  const aliases = [{ alias: 'Mogo', term: 'MoeGo' }]
  assert.equal(applyAliases('The mogo plans, and Mogo-style, but not Mogoal.', aliases), 'The MoeGo plans, and MoeGo-style, but not Mogoal.')
})

test('AssemblyAI receives distinct short key terms up to its cap', () => {
  assert.deepEqual(assemblyAiKeyterms([' MoeGo ', 'moego', '', 'a b c d e f g', 'Gingr', 'Rover'], 2), ['MoeGo', 'Gingr'])
  assert.deepEqual(assemblyAiKeyterms(undefined, 100), [])
})

test('a correction keeps every line, its timing and speaker, and a missing answer keeps the original text', () => {
  const lines = [line('S1', 'our closest competitor is mogo', 0), line('S2', 'and jingle too', 1000), line('S1', 'thanks', 2000)]
  const output = '1: our closest competitor is MoeGo\n2: [S2] and Gingr too\nUPDATE: {"memo":"Pitch about pet software","terms":[{"term":"MoeGo","heardAs":["mogo"],"certainty":"high"}]}'
  const result = parseCorrection(output, lines, 'old memo')
  assert.deepEqual(result.segments.map(segment => segment.text), ['our closest competitor is MoeGo', 'and Gingr too', 'thanks'])
  assert.deepEqual(result.segments.map(segment => [segment.speaker, segment.startMs]), [['S1', 0], ['S2', 1000], ['S1', 2000]])
  assert.equal(result.changed, 2)
  assert.equal(result.memo, 'Pitch about pet software')
  assert.deepEqual(result.terms, [{ term: 'MoeGo', heardAs: ['mogo'], certainty: 'high' }])
  const malformed = parseCorrection('1: x\nUPDATE: {not json', lines.slice(0, 1), 'kept')
  assert.equal(malformed.memo, 'kept')
  assert.deepEqual(malformed.terms, [])
})

test('the correction request names the memo, vocabulary, context and both transcriptions', () => {
  const prompt = correctionPrompt({
    memo: '', tail: [line('S1', 'earlier', 0)], lines: [line('S1', 'hello mogo', 1000)], alternative: [line('S2', 'hello', 1000), line('S2', 'MoeGo', 1500)],
    vocabulary: [{ term: 'MoeGo', heardAs: ['mogo'], status: 'confirmed', source: 'auto', meetings: [], updatedAt: '' }, { term: 'Rover', heardAs: [], status: 'candidate', source: 'auto', meetings: [], updatedAt: '' }],
  })
  assert.equal(prompt, 'MEMO: (meeting just started)\n\nVOCABULARY: MoeGo (heard as: mogo); [candidate] Rover\n\nTAIL:\n[S1] earlier\n\nLINES:\n1: [S1] hello mogo\n\nALTERNATIVE:\n[S2] hello MoeGo')
  assert.match(CORRECTION_SYSTEM, /^You correct the transcript of a live meeting/u)
  assert.match(CORRECTION_SYSTEM, /never paraphrase, summarize/u)
})

test('a corrected stretch replaces only its own lines in the projection', () => {
  let state: any = meetingProjection.init()
  const apply = (type: string, data: any) => { state = meetingProjection.apply(state, { type, data, time: 1, seq: 0 } as any) }
  apply('meeting/start', { meetingId: 'm1', provider: 'assemblyai', providerLabel: 'AAI', sources: { mic: true, others: false } })
  for (const [index, text] of ['a', 'b', 'c'].entries()) apply('meeting/segment', { meetingId: 'm1', source: 'mic', speaker: 'S1', text, startMs: index * 1000, endMs: index * 1000 + 900 })
  apply('meeting/corrected', { meetingId: 'm1', provider: 'p', model: 'm', range: { fromMs: 1000, toMs: 2000 }, segments: [line('S1', 'B', 1000)], changed: 1 })
  assert.deepEqual(state.meetings[0].segments.map((segment: any) => segment.text), ['a', 'B', 'c'])
})

test('long stretches are split into requests of the configured span', () => {
  assert.deepEqual(splitStretch(0, 1_500_000, 600_000), [{ fromMs: 0, toMs: 600_000 }, { fromMs: 600_000, toMs: 1_200_000 }, { fromMs: 1_200_000, toMs: 1_500_000 }])
})

function runnerFixture(answer: string | Error) {
  const events: { type: string; data: any }[] = []
  let projection: any = meetingProjection.init()
  const session = { append: (type: string, data: any) => { events.push({ type, data }); projection = meetingProjection.apply(projection, { type, data, time: 1, seq: events.length } as any) } }
  session.append('meeting/start', { meetingId: 'm1', provider: 'assemblyai', providerLabel: 'AAI', sources: { mic: true, others: false } })
  session.append('meeting/segment', { meetingId: 'm1', source: 'mic', speaker: 'S1', text: 'the mogo plans', startMs: 0, endMs: 900 })
  session.append('meeting/segment', { meetingId: 'm1', source: 'mic', speaker: 'S1', text: 'mogo again', startMs: 70_000, endMs: 71_000 })
  const requests: any[] = []
  const ctx: any = {
    sessionProjections: { stateOf: () => projection },
    get: (name: string) => name !== 'llm' ? undefined : {
      async *stream(request: any) {
        requests.push(request)
        if (answer instanceof Error) throw answer
        yield { type: 'text-delta', text: answer }
        yield { type: 'finish', reason: { kind: 'stop' } }
      },
    },
  }
  const learned: any[] = []
  const store: any = { list: async () => [], learn: async (terms: any[]) => { learned.push(...terms); return terms.length } }
  const policy: any = { provider: 'deepseek-official', model: 'deepseek-flash', reasoningEffort: 'low', maxOutputTokens: 16000, timeoutMs: 60000, maxPromptTerms: 200 }
  return { ctx, agent: { id: 'session-1', session } as any, events, requests, store, policy, learned, projection: () => projection }
}

test('a correction pass is logged before dispatch, then corrects, learns and backfills earlier lines', async () => {
  const f = runnerFixture('1: MoeGo again\nUPDATE: {"memo":"pet software pitch","terms":[{"term":"MoeGo","heardAs":["mogo"],"certainty":"high"}]}')
  const state = newCorrectionState()
  state.correctedUntilMs = 60_000
  const outcome = await correctStretch(f.ctx, f.agent, 'm1' as any, { fromMs: 60_000, toMs: 120_000, alternative: [line('S1', 'MoeGo again', 70_000)] }, state, f.store, f.policy, new AbortController().signal)
  assert.deepEqual(f.events.slice(3).map(event => event.type), ['meeting/correct-request', 'meeting/corrected', 'meeting/corrected'])
  assert.equal(f.events[3]?.data.system, CORRECTION_SYSTEM)
  assert.equal(f.events[3]?.data.reasoningEffort, 'low')
  assert.equal(f.requests[0].model, 'deepseek-flash')
  assert.equal(f.events[5]?.data.backfill, true)
  assert.deepEqual(f.projection().meetings[0].segments.map((segment: any) => segment.text), ['the MoeGo plans', 'MoeGo again'])
  assert.equal(state.correctedUntilMs, 120_000)
  assert.equal(state.memo, 'pet software pitch')
  assert.equal(outcome.vocabularyChanged, true)
  assert.deepEqual(f.learned.map(term => term.term), ['MoeGo'])
})

test('a failed correction is logged and leaves the transcript and progress unchanged', async () => {
  const f = runnerFixture(new Error('model unavailable'))
  const state = newCorrectionState()
  await correctStretch(f.ctx, f.agent, 'm1' as any, { fromMs: 0, toMs: 60_000, alternative: [] }, state, f.store, f.policy, new AbortController().signal)
  assert.deepEqual(f.events.slice(3).map(event => event.type), ['meeting/correct-request', 'meeting/correct-failed'])
  assert.match(f.events[4]?.data.error, /model unavailable/u)
  assert.equal(state.correctedUntilMs, 0)
  assert.deepEqual(f.projection().meetings[0].segments.map((segment: any) => segment.text), ['the mogo plans', 'mogo again'])
})
