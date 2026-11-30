import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import MeetingController from '../../packages/meeting-controller/src/index.ts'
import { VocabularyStore } from '../../packages/meeting-controller/src/correction-runner.ts'
import type { VocabularyTermRecord } from '../../packages/meeting-controller/src/vocabulary.ts'
import { meetingProjection } from '../../packages/meeting-controller/src/projection.ts'
import { meetingDefinition } from '../../packages/ui-meeting/src/client/meeting-definitions.ts'
import { extractWindow, mixRecording, BYTES_PER_MS } from '../../packages/meeting-controller/src/recorder.ts'
import { windowSpeakers } from '../../packages/meeting-controller/src/index.ts'
import { segmentsByPause } from '../../packages/asr/asr/src/batch.ts'
import { MeetingUsage } from '../../packages/meeting-controller/src/usage.ts'
import { XaiProvider, decodeXaiBatch } from '../../packages/asr/asr-xai/src/provider.ts'
import { AssemblyAiProvider, decodeAssemblyAiTranscript } from '../../packages/asr/asr-assemblyai/src/provider.ts'

const methods = MeetingController.prototype as any
const word = (text: string, startMs: number, endMs: number, speaker?: string) => ({ text, startMs, endMs, ...speaker === undefined ? {} : { speaker } })

test('words break on a speaker change, a long pause, and the size bound', () => {
  const words = [word('Hello', 0, 400, 'a'), word('there', 450, 800, 'a'), word('Hi', 900, 1100, 'b'), word('again', 4000, 4300, 'b')]
  assert.deepEqual(segmentsByPause(words).map(s => [s.speaker, s.text, s.startMs, s.endMs]), [
    ['a', 'Hello there', 0, 800], ['b', 'Hi', 900, 1100], ['b', 'again', 4000, 4300],
  ])
  const long = Array.from({ length: 10 }, (_, index) => word('word', index * 100, index * 100 + 90))
  assert.equal(segmentsByPause(long, ' ', { gapMs: 5000, maxSpanMs: 350, maxChars: 1000 }).length, 4)
  assert.equal(segmentsByPause([]).length, 0)
})

test('xAI batch response becomes timed segments, or one segment without word timings', () => {
  const segments = decodeXaiBatch({ words: [
    { text: 'Good', start: 0.5, end: 0.9, speaker: 0 }, { text: 'morning', start: 0.9, end: 1.4, speaker: 0 },
    { text: 'Yes', start: 1.6, end: 1.9, speaker: 1 },
  ] })
  assert.deepEqual(segments.map(s => [s.speaker, s.text, s.startMs, s.endMs, s.final]), [['0', 'Good morning', 500, 1400, true], ['1', 'Yes', 1600, 1900, true]])
  assert.deepEqual(decodeXaiBatch({ text: ' Hi ', duration: 2 }), [{ text: 'Hi', startMs: 0, endMs: 2000, final: true }])
  assert.deepEqual(decodeXaiBatch({}), [])
})

test('xAI uploads the WAV with the file last and sends the key only as a bearer header', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'refine-xai-'))
  try {
    const path = join(dir, 'a.wav')
    await writeFile(path, Buffer.from('RIFF....WAVE'))
    const calls: any[] = []
    const provider = new XaiProvider({
      id: 'xai' as any, credentialRef: 'XAI_API_KEY', endpoint: 'wss://x', model: 'grok-voice-transcribe-2.0', endpointingMs: 400,
      connectTimeoutMs: 1, endTimeoutMs: 1, batchEndpoint: 'https://api.test/v1/stt', batchTimeoutMs: 5000,
      resolveApiKey: async () => 'secret-key',
      fetch: (async (url: string, init: any) => {
        calls.push({ url, init })
        return new Response(JSON.stringify({ words: [{ text: 'ok', start: 0, end: 1, speaker: 0 }] }), { status: 200 })
      }) as any,
    })
    const segments = await provider.transcribeFile({ path, language: 'en', diarize: true, signal: new AbortController().signal })
    assert.equal(segments[0]?.text, 'ok')
    assert.equal(calls[0].url, 'https://api.test/v1/stt')
    assert.equal(calls[0].init.headers.Authorization, 'Bearer secret-key')
    const keys = [...(calls[0].init.body as FormData).keys()]
    assert.deepEqual(keys, ['model', 'diarize', 'language', 'format', 'file'])
    assert.equal((calls[0].init.body as FormData).get('diarize'), 'true')
    const refused = new XaiProvider({
      id: 'xai' as any, credentialRef: 'K', endpoint: 'wss://x', model: 'm', endpointingMs: 400, connectTimeoutMs: 1, endTimeoutMs: 1,
      batchEndpoint: 'https://api.test/v1/stt', batchTimeoutMs: 5000, resolveApiKey: async () => 'secret-key',
      fetch: (async () => new Response('quota exhausted', { status: 429 })) as any,
    })
    await assert.rejects(refused.transcribeFile({ path, diarize: true, signal: new AbortController().signal }), /xAI responded 429: quota exhausted/)
  } finally { await rm(dir, { recursive: true, force: true }) }
})

test('AssemblyAI uploads, submits one job, polls to completion, and reads utterances', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'refine-aai-'))
  try {
    const path = join(dir, 'a.wav')
    await writeFile(path, Buffer.from('RIFF....WAVE'))
    const calls: { url: string; method: string; body?: unknown; auth?: string }[] = []
    let polls = 0
    const provider = new AssemblyAiProvider({
      id: 'assemblyai' as any, credentialRef: 'K', endpoint: 'wss://x', speechModel: 'm', mode: 'max_accuracy', connectTimeoutMs: 1, endTimeoutMs: 1,
      batchEndpoint: 'https://aai.test/', batchSpeechModels: ['universal-3-pro', 'universal-2'], pollIntervalMs: 1, batchTimeoutMs: 5000,
      resolveApiKey: async () => 'aai-key',
      fetch: (async (url: string, init: any) => {
        const method = init?.method ?? 'GET'
        calls.push({ url, method, auth: init?.headers?.Authorization, ...typeof init?.body === 'string' ? { body: JSON.parse(init.body) } : {} })
        if (url.endsWith('/v2/upload')) return new Response(JSON.stringify({ upload_url: 'https://cdn.test/u1' }))
        if (url.endsWith('/v2/transcript')) return new Response(JSON.stringify({ id: 't1', status: 'queued' }))
        polls += 1
        return new Response(JSON.stringify(polls < 2 ? { id: 't1', status: 'processing' } : {
          id: 't1', status: 'completed', utterances: [{ speaker: 'A', text: ' Hello. ', start: 100, end: 900 }, { speaker: 'B', text: 'Hi.', start: 1000, end: 1500 }],
          words: [{ text: 'Hello.', start: 100, end: 900, speaker: 'A' }, { text: 'Hi.', start: 1000, end: 1500, speaker: 'B' }],
        }))
      }) as any,
    })
    const segments = await provider.transcribeFile({ path, diarize: true, signal: new AbortController().signal })
    assert.deepEqual(segments.map(s => [s.speaker, s.text, s.startMs, s.endMs]), [['A', 'Hello.', 100, 900], ['B', 'Hi.', 1000, 1500]])
    assert.deepEqual(calls.map(c => `${c.method} ${c.url}`), [
      'POST https://aai.test/v2/upload', 'POST https://aai.test/v2/transcript', 'GET https://aai.test/v2/transcript/t1', 'GET https://aai.test/v2/transcript/t1',
    ])
    assert.ok(calls.every(c => c.auth === 'aai-key'))
    assert.deepEqual(calls[1]?.body, { audio_url: 'https://cdn.test/u1', speech_models: ['universal-3-pro', 'universal-2'], speaker_labels: true, language_detection: true })
    assert.deepEqual(decodeAssemblyAiTranscript({ words: [word('a', 0, 100, 'A') as any, word('b', 150, 300, 'A') as any] }).map(s => s.text), ['a b'])
    assert.deepEqual(decodeAssemblyAiTranscript({ utterances: [{ speaker: 'A', text: 'Only turns', start: 5, end: 9 }] }).map(s => [s.text, s.startMs]), [['Only turns', 5]])
    const lecture = Array.from({ length: 60 }, (_, index) => ({ text: 'w', start: index * 1000, end: index * 1000 + 400, speaker: 'A' }))
    assert.ok(decodeAssemblyAiTranscript({ words: lecture, utterances: [{ speaker: 'A', text: 'one turn', start: 0, end: 60_000 }] }).length > 1)
    const failing = new AssemblyAiProvider({
      id: 'assemblyai' as any, credentialRef: 'K', endpoint: 'wss://x', speechModel: 'm', mode: 'max_accuracy', connectTimeoutMs: 1, endTimeoutMs: 1,
      batchEndpoint: 'https://aai.test', batchSpeechModels: ['universal-2'], pollIntervalMs: 1, batchTimeoutMs: 5000, resolveApiKey: async () => 'k',
      fetch: (async (url: string) => url.endsWith('/v2/upload') ? new Response(JSON.stringify({ upload_url: 'u' }))
        : url.endsWith('/v2/transcript') ? new Response(JSON.stringify({ id: 't' }))
        : new Response(JSON.stringify({ status: 'error', error: 'audio too short' }))) as any,
    })
    await assert.rejects(failing.transcribeFile({ path, language: 'en', diarize: false, signal: new AbortController().signal }), /audio too short/)
  } finally { await rm(dir, { recursive: true, force: true }) }
})

function controllerFixture(provider: any, config: any = {}) {
  const events: { type: string; data: any }[] = []
  const owner: any = { agent: { id: 'session-1', session: { append: (type: string, data: any) => events.push({ type, data }) } } }
  const controller = Object.create(methods)
  controller.config = { autoRefine: true, correction: { enabled: false, maxFavouredTerms: 100 }, ...config }
  controller.lifetime = new AbortController()
  controller.vocabulary = { favoured: async () => [] }
  controller.usage = { speech: () => () => {} }
  controller.ctx = {
    asr: { list: () => provider ? [{ id: provider.id }] : [], get: (id: string) => { if (provider?.id !== id) throw new Error('not registered'); return provider } },
    sessionProjections: { stateOf: () => undefined },
  }
  return { events, owner, controller }
}
const job = { meetingId: 'm1', path: '/tmp/m1.wav', sources: { mic: true, others: false }, preferred: 'soniox', language: 'en' }

test('meeting start validates the provider language and sends automatic without a language hint', async () => {
  const requests: { language?: string }[] = []
  const provider = { id: 'xai', label: 'xAI', languages: ['auto', 'en', 'ja'],
    open: async (request: { language?: string }) => {
      requests.push(request)
      return { write() {}, async end() {}, segments: { async *[Symbol.asyncIterator]() {} } }
    },
  }
  for (const language of ['auto', 'ja']) {
    const f = controllerFixture(provider)
    f.controller.owner = () => f.owner
    f.controller.reconcile = () => undefined
    f.controller.broadcast = () => undefined
    f.owner.agent.session.append = (type: string, data: unknown) => ({ type, data, time: 1 })
    const begin = (language: string) => methods.start.call(f.controller, f.owner.agent,
      { provider: 'xai', language, sources: { mic: false, others: true } }, new AbortController().signal)
    await assert.rejects(begin('fr'), /does not support the selected meeting language/u)
    const info = await begin(language)
    assert.equal(info.language, language)
  }
  assert.equal(requests.length, 2)
  assert.equal(Object.hasOwn(requests[0]!, 'language'), false)
  assert.equal(requests[1]?.language, 'ja')
})

test('stopping a recording automatically requests one summary after the final correction', async () => {
  const f = controllerFixture(undefined, {
    maxBufferedBytes: 65536,
    correction: { enabled: true, provider: 'deepseek-official', model: 'deepseek-flash', reasoningEffort: 'low' },
  })
  let state = meetingProjection.init()
  const { session } = f.owner.agent
  session.append = (type, data) => {
    const event = { type, data, seq: f.events.length, time: Date.now() }
    f.events.push(event)
    state = meetingProjection.apply(state, event)
  }
  session.append('meeting/start', { meetingId: 'm1', provider: 'xai', providerLabel: 'xAI', sources: { mic: true, others: false } })
  const raw = { speaker: 'S2', text: 'Deliver on someday.', startMs: 0, endMs: 1000 }
  session.append('meeting/segment', { meetingId: 'm1', source: 'mic', ...raw })
  const meeting = {
    info: { id: 'm1', phase: 'recording', segments: 1 }, channels: [], abort: new AbortController(),
    partials: new Map(), liveSegments: [raw], correction: {},
  }
  f.owner.sequence = 0
  f.owner.followers = new Set()
  f.controller.owner = () => f.owner
  f.controller.ctx.sessionProjections.stateOf = () => state
  const final = Promise.withResolvers()
  f.controller.correctLive = () => { meeting.correction.job = final.promise.then(() => {
    session.append('meeting/corrected', {
      meetingId: 'm1', range: { fromMs: 0, toMs: 1001 }, segments: [{ ...raw, text: 'Deliver on Monday.' }],
    })
  }) }
  const requests = []
  f.controller.ctx.get = () => ({ stream: async function* (request) {
    requests.push(request)
    yield { type: 'text-delta', text: '- 周一交付' }
    yield { type: 'finish', reason: { kind: 'stop' } }
  } })

  await methods.stopMeeting.call(f.controller, f.owner, meeting, 'user')
  const summary = f.owner.summaries.get('m1')
  assert.equal(state.meetings[0].summary.status, 'pending')
  assert.deepEqual(requests, [])
  const stream = methods.follow.call(f.controller, f.owner.agent, new AbortController().signal)[Symbol.asyncIterator]()
  await stream.next()
  await stream.return?.()
  assert.equal(state.meetings[0].summary.status, 'pending')
  final.resolve()
  await summary
  assert.equal(requests.length, 1)
  assert.match(requests[0].messages[0].content[0].text, /Deliver on Monday/)
  assert.deepEqual(state.meetings[0].summary, { status: 'complete', text: '- 周一交付' })
})

test('reopening a finished meeting settles an interrupted summary without starting a new model call', async () => {
  const { controller, owner, events } = controllerFixture(undefined, { maxBufferedBytes: 65536 })
  controller.owner = () => owner
  owner.followers = new Set()
  owner.sequence = 0
  let state = meetingProjection.init()
  controller.ctx.sessionProjections.stateOf = () => state
  owner.agent.session.append = (type, data) => {
    const event = { type, data, seq: events.length, time: Date.now() }
    events.push(event)
    state = meetingProjection.apply(state, event)
  }
  owner.agent.session.append('meeting/start', { meetingId: 'm1', provider: 'xai', providerLabel: 'xAI' })
  owner.agent.session.append('meeting/stop', { meetingId: 'm1', reason: 'user' })
  owner.agent.session.append('meeting/summary', { meetingId: 'm1', summary: { status: 'pending' } })

  for (let viewer = 0; viewer < 2; viewer += 1) {
    const stream = methods.follow.call(controller, owner.agent, new AbortController().signal)[Symbol.asyncIterator]()
    await stream.next()
    await stream.return?.()
  }
  assert.deepEqual(state.meetings[0]?.summary, {
    status: 'failed', error: 'Summary generation was interrupted', interrupted: true,
  })
  assert.equal(events.filter(event => event.type === 'meeting/summary').length, 2)
  assert.equal(owner.summaries, undefined)
})

test('a finished recording is re-transcribed and logged with speakers numbered by first appearance', async () => {
  const requests: any[] = []
  const provider = { id: 'xai', label: 'xAI Grok', transcribeFile: async (request: any) => {
    requests.push(request)
    return [{ text: 'One', speaker: '1', startMs: 0, endMs: 100, final: true }, { text: 'Two', speaker: '0', startMs: 200, endMs: 300, final: true }, { text: 'Three', speaker: '1', startMs: 400, endMs: 500, final: true }]
  } }
  const f = controllerFixture(provider)
  methods.beginRefine.call(f.controller, f.owner, job)
  assert.ok(f.owner.refining)
  methods.beginRefine.call(f.controller, f.owner, job)
  await f.owner.refining
  assert.equal(requests.length, 1)
  assert.equal(requests[0].language, 'en')
  assert.equal(requests[0].diarize, true)
  assert.deepEqual(f.events.map(e => e.type), ['meeting/refine-start', 'meeting/refined'])
  assert.deepEqual(f.events[1]?.data.segments.map((s: any) => s.speaker), ['S1', 'S2', 'S1'])
  assert.equal(f.events[1]?.data.source, 'mic')
  assert.equal(f.events[1]?.data.provider, 'xai')
  assert.equal(f.owner.refining, undefined)
})

test('re-transcribing recordings from different Sessions uses the current shared vocabulary', async () => {
  const records = new Map<string, VocabularyTermRecord>()
  const table = {
    get: (key: string) => records.get(key),
    entries: () => records.entries(),
    async put(key: string, record: VocabularyTermRecord) { await Promise.resolve(); records.set(key, record) },
    async delete(key: string) { return records.delete(key) },
  }
  const requests: string[][] = []
  const provider = { id: 'xai', label: 'xAI Grok', transcribeFile: async ({ vocabulary }) => {
    requests.push(vocabulary)
    return [{ text: 'We use these terms.', startMs: 0, endMs: 100, final: true }]
  } }
  const f = controllerFixture(provider)
  const other = controllerFixture(provider).owner
  other.agent.id = 'session-2'
  const storageDomain = { open: async () => ({ table: () => table }) }
  f.controller.vocabulary = new VocabularyStore({get: () => storageDomain} as any, {confirmAfterMeetings: 2, confirmHighCertainty: false})

  await Promise.all([
    f.controller.vocabulary.learn([{ term: 'Feature Store', heardAs: ['feature story'] }], 'm1'),
    f.controller.vocabulary.learn([{ term: 'Feature Store' }], 'm2'),
  ])
  await f.controller.vocabulary.learn([{ term: 'Data Mart' }], 'm1')
  await methods.saveVocabularyTerm.call(f.controller, { term: 'dbt', status: 'confirmed' })
  methods.beginRefine.call(f.controller, f.owner, job)
  await f.owner.refining
  assert.deepEqual(requests[0], ['dbt', 'Feature Store'])

  await methods.deleteVocabularyTerm.call(f.controller, 'dbt')
  await methods.saveVocabularyTerm.call(f.controller, { term: '特征工程', status: 'confirmed' })
  methods.beginRefine.call(f.controller, other, { ...job, meetingId: 'm2' })
  await other.refining
  assert.deepEqual(requests[1], ['特征工程', 'Feature Store'])
})

test('a failed or empty re-transcription is logged and never replaces the live transcript', async () => {
  for (const [transcribe, message] of [
    [async () => { throw new Error('xAI responded 429') }, /429/u], [async () => [], /no speech/u],
  ] as const) {
    const f = controllerFixture({ id: 'xai', label: 'xAI Grok', transcribeFile: transcribe })
    methods.beginRefine.call(f.controller, f.owner, { ...job, sources: { mic: false, others: true } })
    await f.owner.refining
    assert.deepEqual(f.events.map(e => e.type), ['meeting/refine-start', 'meeting/refine-failed'])
    assert.match(f.events[1]?.data.error, message)
  }
})

test('the meeting provider is used when it supports files, otherwise any provider that does, and none leaves the transcript alone', async () => {
  const streamingOnly = { id: 'soniox', label: 'Soniox' }
  const f = controllerFixture(streamingOnly)
  methods.beginRefine.call(f.controller, f.owner, job)
  assert.equal(f.owner.refining, undefined)
  assert.deepEqual(f.events, [])
  assert.throws(() => methods.refineProviderFor.call(f.controller, 'soniox'), /No registered speech provider/)
  const configured = controllerFixture({ id: 'assemblyai', label: 'AssemblyAI', transcribeFile: async () => [] }, { refineProvider: 'assemblyai' })
  assert.equal(methods.refineProviderFor.call(configured.controller, 'xai').id, 'assemblyai')
  const missing = controllerFixture({ id: 'xai', label: 'x', transcribeFile: async () => [] }, { refineProvider: 'gone' })
  assert.equal(methods.refineProviderFor.call(missing.controller, 'also-gone').id, 'xai')
  assert.throws(() => methods.refineProviderFor.call(missing.controller, 'xai', 'xai', 'ja'), /cannot calibrate a recording in "ja"/u)
})

test('refining on request needs a stopped meeting with a saved recording and one job at a time', async () => {
  let release!: () => void
  const gate = new Promise<void>((resolve) => { release = resolve })
  const provider = { id: 'xai', label: 'xAI Grok', transcribeFile: async () => { await gate; return [{ text: 'Hi', speaker: '0', startMs: 0, endMs: 10, final: true }] } }
  const f = controllerFixture(provider)
  const meetings: any[] = [
    { meetingId: 'live', provider: 'xai', startedAt: 1, sources: { mic: false, others: true } },
    { meetingId: 'done', provider: 'xai', startedAt: 1, stoppedAt: 2, language: 'zh', sources: { mic: false, others: true } },
  ]
  f.controller.owners = new Map()
  f.controller.ctx.sessionProjections = { stateOf: () => ({ meetings }) }
  f.controller.recordingStore = { find: async (_session: string, id: string) => id === 'done' ? { path: '/tmp/done.wav' } : undefined }
  f.controller.owner = () => f.owner
  const agent = f.owner.agent
  await assert.rejects(methods.refineMeeting.call(f.controller, agent, 'nope'), /No stopped meeting/)
  await assert.rejects(methods.refineMeeting.call(f.controller, agent, 'live'), /No stopped meeting/)
  await methods.refineMeeting.call(f.controller, agent, 'done')
  await assert.rejects(methods.refineMeeting.call(f.controller, agent, 'done'), /already being re-transcribed/)
  release()
  await f.owner.refining
  assert.equal(f.events[1]?.data.source, 'others')
})

test('the projection and the client fold replace live segments with the refined transcript and keep failures visible', () => {
  let state: any = meetingProjection.init()
  const send = (type: string, data: any, seq: number) => { state = meetingProjection.apply(state, { type, data, seq, time: 1000 + seq } as any) }
  send('meeting/start', { meetingId: 'm', provider: 'xai', providerLabel: 'xAI', sources: { mic: true, others: false } }, 0)
  send('meeting/segment', { meetingId: 'm', source: 'mic', speaker: 'S1', text: 'live text', startMs: 0, endMs: 10 }, 1)
  send('meeting/stop', { meetingId: 'm', reason: 'user', segments: 1 }, 2)
  send('meeting/refine-start', { meetingId: 'm', provider: 'xai', providerLabel: 'xAI' }, 3)
  assert.equal(state.meetings[0].segments[0].text, 'live text')
  send('meeting/refined', { meetingId: 'm', provider: 'xai', providerLabel: 'xAI', source: 'mic', segments: [
    { speaker: 'S1', text: 'better one', startMs: 0, endMs: 10 }, { speaker: 'S2', text: 'better two', startMs: 20, endMs: 30 },
  ] }, 4)
  assert.deepEqual(state.meetings[0].segments.map((s: any) => s.text), ['better one', 'better two'])
  assert.equal(state.meetings[0].refinedBy, 'xAI')
  assert.deepEqual(state.meetings[0].sources, { mic: true, others: false })

  const definition = meetingDefinition as any
  const match = (type: string, data: any, seq: number) => ({ id: 'm', role: 'update', event: { type, data, seq, time: 1000 + seq } })
  let transcript = definition.start({}, { id: 'm', role: 'start', event: { type: 'meeting/start', data: { meetingId: 'm', provider: 'xai', providerLabel: 'xAI', sources: { mic: true, others: false } }, seq: 0, time: 1000 } })
  const update = (type: string, data: any, seq: number) => { transcript = definition.update({ state: transcript }, match(type, data, seq)) }
  update('meeting/segment', { meetingId: 'm', source: 'mic', speaker: 'S1', text: 'live text', startMs: 0, endMs: 10 }, 1)
  update('meeting/refine-start', { meetingId: 'm', provider: 'xai', providerLabel: 'xAI' }, 3)
  assert.deepEqual(transcript.refinement, { state: 'running', providerLabel: 'xAI' })
  update('meeting/refine-failed', { meetingId: 'm', provider: 'xai', providerLabel: 'xAI', error: 'quota' }, 4)
  assert.deepEqual(transcript.refinement, { state: 'failed', providerLabel: 'xAI', error: 'quota' })
  assert.equal(transcript.segments[0].text, 'live text')
  update('meeting/refined', { meetingId: 'm', provider: 'xai', providerLabel: 'xAI', source: 'mic', segments: [
    { speaker: 'S1', text: 'better one', startMs: 0, endMs: 10 }, { speaker: 'S2', text: 'better two', startMs: 20, endMs: 30 },
  ] }, 5)
  assert.deepEqual(transcript.refinement, { state: 'done', providerLabel: 'xAI' })
  assert.deepEqual(transcript.segments.map((s: any) => s.text), ['better one', 'better two'])
  assert.equal(new Set(transcript.segments.map((s: any) => s.seq)).size, 2)
})

test('a window is cut from the live parts at channel time, and the saved WAV starts at the first frame', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'refine-window-'))
  try {
    const samples = (value: number, ms: number) => { const b = Buffer.alloc(ms * BYTES_PER_MS); for (let i = 0; i < b.length / 2; i += 1) b.writeInt16LE(value, i * 2); return b }
    // The mic's first frame arrived 500 ms after the recorder started: 3 s of 100 then 3 s of 200.
    await writeFile(join(dir, '.m1.mic.500.pcm'), Buffer.concat([samples(100, 3000), samples(200, 3000)]))
    const target = join(dir, 'window.wav')
    const span = await extractWindow(dir, 'm1' as any, 2000, 1e9, target)
    assert.deepEqual(span, { fromMs: 2000, toMs: 6000 })
    const { readFile } = await import('node:fs/promises')
    const wav = await readFile(target)
    assert.equal(wav.length, 44 + 4000 * BYTES_PER_MS)
    assert.equal(wav.readInt16LE(44), 100)
    assert.equal(wav.readInt16LE(44 + 1000 * BYTES_PER_MS), 200)
    assert.equal(await extractWindow(dir, 'm1' as any, 5500, 1e9, target), undefined)
    const full = await mixRecording(dir, 'm1' as any, 0)
    assert.equal((await readFile(full as string)).length, 44 + 6000 * BYTES_PER_MS)
  } finally { await rm(dir, { recursive: true, force: true }) }
})

test('window speakers keep the live label they overlap most and number new voices after the live ones', () => {
  const live = [{ speaker: 'S1', startMs: 0, endMs: 5000 }, { speaker: 'S2', startMs: 5000, endMs: 9000 }]
  const refined = [
    { speaker: 'B', startMs: 100, endMs: 4800 }, { speaker: 'A', startMs: 5200, endMs: 8800 }, { speaker: 'C', startMs: 9000, endMs: 9500 },
  ]
  const map = windowSpeakers(refined, live, 0, 10000)
  assert.deepEqual([...map], [['B', 'S1'], ['A', 'S2'], ['C', 'S3']])
  assert.deepEqual([...windowSpeakers([{ speaker: 'x', startMs: 0, endMs: 10 }], [], 0, 100)], [['x', 'S1']])
})

test('a refined window replaces only its stretch and later live text inside it is ignored', () => {
  let state: any = meetingProjection.init()
  const send = (type: string, data: any, seq: number) => { state = meetingProjection.apply(state, { type, data, seq, time: 1000 + seq } as any) }
  const seg = (text: string, startMs: number) => ({ meetingId: 'm', source: 'mic', speaker: 'S1', text, startMs, endMs: startMs + 500 })
  send('meeting/start', { meetingId: 'm', provider: 'xai', providerLabel: 'xAI', sources: { mic: true, others: false } }, 0)
  send('meeting/segment', seg('keep early', 0), 1)
  send('meeting/segment', seg('replace me', 2000), 2)
  send('meeting/segment', seg('live edge', 9000), 3)
  send('meeting/refined', { meetingId: 'm', provider: 'xai', providerLabel: 'xAI', source: 'mic', range: { fromMs: 1000, toMs: 8000 },
    segments: [{ speaker: 'S1', text: 'better a', startMs: 1500, endMs: 2000 }, { speaker: 'S2', text: 'better b', startMs: 4000, endMs: 4500 }] }, 4)
  send('meeting/segment', seg('late duplicate', 3000), 5)
  send('meeting/segment', seg('new live', 12000), 6)
  assert.deepEqual(state.meetings[0].segments.map((s: any) => s.text), ['keep early', 'better a', 'better b', 'live edge', 'new live'])
  assert.equal(state.meetings[0].refinedUntilMs, 8000)
})

test('a live window sends the audio since the last window, offsets the result, and logs a ranged refinement', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'refine-live-'))
  try {
    await writeFile(join(dir, '.m1.mic.0.pcm'), Buffer.alloc(60_000 * BYTES_PER_MS))
    const requests: any[] = []
    const provider = { id: 'xai', label: 'xAI Grok', transcribeFile: async (request: any) => {
      requests.push(request)
      return [
        { text: 'inside', speaker: '0', startMs: 6000, endMs: 9000, final: true },
        { text: 'tail', speaker: '0', startMs: 50_000, endMs: 52_000, final: true },
      ]
    } }
    const f = controllerFixture(provider, { liveRefineTailMs: 15_000, liveRefineOverlapMs: 5000 })
    f.controller.usage = new MeetingUsage(dir, error => { throw error })
    f.controller.ctx.sessionProjections = { stateOf: () => ({ meetings: [{ meetingId: 'm1', segments: [{ speaker: 'S2', startMs: 20_000, endMs: 24_000 }] }] }) }
    const meeting: any = {
      info: { id: 'm1', phase: 'recording', provider: 'xai', sources: { mic: true, others: false } }, abort: new AbortController(),
      recorder: { dir, meetingId: 'm1' }, refinedUntilMs: 20_000,
    }
    methods.refineWindow.call(f.controller, f.owner, { ...meeting, refineProvider: null })
    assert.deepEqual(requests, [])
    methods.refineWindow.call(f.controller, f.owner, meeting)
    assert.ok(meeting.windowJob)
    methods.refineWindow.call(f.controller, f.owner, meeting)
    await meeting.windowJob
    assert.equal(requests.length, 1)
    const usage = await f.controller.usage.report(f.owner.agent.id)
    assert.equal(usage.breakdown[0]?.kind, 'refine')
    assert.equal(usage.current?.audioMs, 45_000)
    assert.equal(usage.current?.usd, 0.00125)
    assert.equal(meeting.refinedUntilMs, 45_000)
    assert.deepEqual(f.events.map(e => e.type), ['meeting/refined'])
    assert.deepEqual(f.events[0]?.data.range, { fromMs: 20_000, toMs: 45_000 })
    assert.deepEqual(f.events[0]?.data.segments, [{ speaker: 'S2', text: 'inside', startMs: 21_000, endMs: 24_000 }])
    const { access } = await import('node:fs/promises')
    await assert.rejects(access(join(dir, '.m1.window.wav')))
    meeting.info.phase = 'stopped'
    methods.refineWindow.call(f.controller, f.owner, meeting)
    assert.equal(meeting.windowJob, undefined)
  } finally { await rm(dir, { recursive: true, force: true }) }
})
