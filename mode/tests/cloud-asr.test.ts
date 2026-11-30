import assert from 'node:assert/strict'
import { createHash, createHmac } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import type { AsrOpenRequest, AsrSegment } from '@deepseek-ai/dsh-asr'
import { apply } from '../../packages/asr/asr-cloud/src/index.ts'
import { cloudSpeech } from '../../packages/asr/asr-cloud/src/catalog.ts'
import { fileBailian, openBailian } from '../../packages/asr/asr-cloud/src/bailian.ts'
import { fileDoubao, openDoubao } from '../../packages/asr/asr-cloud/src/doubao.ts'
import { fileTencent, openTencent, tencentWebSocketUrl } from '../../packages/asr/asr-cloud/src/tencent.ts'
import { fileYoudao, openYoudao } from '../../packages/asr/asr-cloud/src/youdao.ts'
import { wavChunks } from '../../packages/asr/asr-cloud/src/common.ts'
import { wavHeader } from '../../packages/asr/asr/src/wav.ts'

const youdao = { appId: 'yd-app', appSecret: 'yd-secret' }
const bailian = { workspaceId: 'llm-fixture', apiKey: 'bailian-key' }
const tencent = { appId: '12345', secretId: 'tx-id', secretKey: 'tx-secret' }
const doubao = 'volc-fixture-key'
const request: AsrOpenRequest = { language: 'zh', diarize: true, vocabulary: ['机器学习'], signal: new AbortController().signal }
const expected: AsrSegment = { text: '会议', startMs: 12, endMs: 79, final: true }

test('all four cloud providers advertise live and recorded recognition', () => {
  const providers: { id: string; fileLabel?: string; credentialRef: string; languages?: readonly string[]; fileLanguages?: readonly string[] }[] = []
  apply({ asr: { register: provider => {
    providers.push(provider)
    return () => {}
  } } } as Parameters<typeof apply>[0])
  assert.deepEqual(providers.map(({ id, fileLabel, credentialRef }) => [id, fileLabel, credentialRef]),
    Object.entries(cloudSpeech).map(([id, spec]) => [id, spec.fileLabel, spec.ref]))
  const byId = new Map(providers.map(provider => [provider.id, provider]))
  assert.ok(byId.get('bailian')?.languages?.includes('es'))
  assert.ok(byId.get('youdao')?.languages?.includes('ja'))
  assert.equal(byId.get('youdao')?.languages?.includes('fr'), false)
  assert.ok(byId.get('youdao')?.fileLanguages?.includes('fr'))
  assert.deepEqual(byId.get('doubao')?.languages, ['auto'])
})

test('Tencent sends the selected documented engine instead of falling back to Chinese and English', () => {
  for (const language of ['es', 'fr', 'ja']) {
    const url = new URL(tencentWebSocketUrl({ ...request, language }, tencent))
    assert.equal(url.searchParams.get('engine_model_type'), `16k_${language}`)
    assert.equal(url.searchParams.has('hotword_list'), false)
  }
  const { language: _language, ...automatic } = request
  assert.equal(new URL(tencentWebSocketUrl(automatic, tencent)).searchParams.get('engine_model_type'), '16k_zh_en')
  assert.throws(() => tencentWebSocketUrl({ ...request, language: 'xx' }, tencent), /language "xx"/u)
})

test('each WebSocket maps connection, audio, results and end to the ASR stream', async () => {
  const sockets: Socket[] = []
  class Socket extends EventTarget {
    static readonly OPEN = 1
    static readonly CONNECTING = 0
    readyState = Socket.CONNECTING
    sent: (string | Uint8Array)[] = []
    constructor(readonly url: string, readonly init: { headers: Record<string, string> }) { super(); sockets.push(this) }
    open() { this.readyState = Socket.OPEN; this.dispatchEvent(new Event('open')) }
    receive(value: unknown) { this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(value) })) }
    send(value: string | Uint8Array) { this.sent.push(value) }
    close() { this.readyState = 3 }
  }
  const original = globalThis.WebSocket
  globalThis.WebSocket = Socket as unknown as typeof WebSocket
  try {
    const cases = [
      {
        open: () => openYoudao(request, youdao), ready: { action: 'started', errorCode: '0' },
        results: [{ action: 'recognition', errorCode: '0', result: [{ st: { sentence: '会议', partial: false, bg: 12, ed: 79 } }] }],
        done: { errorCode: '0', isEnd: true }, check(socket: Socket) {
          const url = new URL(socket.url)
          const { searchParams: query } = url
          const signed = createHash('sha256').update(youdao.appId + query.get('salt') + query.get('curtime') + youdao.appSecret).digest('hex')
          assert.equal(query.get('sign'), signed)
          assert.equal(Buffer.from(socket.sent[0] as Uint8Array).toString('ascii', 0, 4), 'RIFF')
          assert.deepEqual(socket.sent[1], Uint8Array.of(1, 2))
          assert.deepEqual(JSON.parse(Buffer.from(socket.sent[2] as Uint8Array).toString()), { end: 'true' })
        },
      },
      {
        open: () => openBailian(request, bailian), ready: { header: { event: 'task-started' } },
        results: [{ header: { event: 'result-generated' }, payload: { output: { sentence: {
          text: '会议', begin_time: 12, end_time: 79, sentence_end: true,
        } } } }],
        done: { header: { event: 'task-finished' } }, check(socket: Socket) {
          assert.equal(socket.init.headers.Authorization, 'Bearer bailian-key')
          const hello = JSON.parse(String(socket.sent[0]))
          assert.equal(hello.payload.parameters.format, 'pcm')
          assert.deepEqual(socket.sent[1], Uint8Array.of(1, 2))
          assert.equal(JSON.parse(String(socket.sent[2])).header.task_id, hello.header.task_id)
        },
      },
      {
        open: () => openTencent(request, tencent), ready: { code: 0 },
        results: [{ code: 0, result: { voice_text_str: '会议', start_time: 12, end_time: 79, slice_type: 2 } }],
        done: { code: 0, final: 1 }, check(socket: Socket) {
          const url = new URL(socket.url)
          const signature = url.searchParams.get('signature')
          url.searchParams.delete('signature')
          const params = [...url.searchParams].map(([key, value]) => `${key}=${value}`).join('&')
          assert.equal(signature, createHmac('sha1', tencent.secretKey).update(`${url.host}${url.pathname}?${params}`).digest('base64'))
          assert.equal(url.searchParams.get('voice_format'), '1')
          assert.deepEqual(socket.sent[0], Uint8Array.of(1, 2))
          assert.deepEqual(JSON.parse(String(socket.sent[1])), { type: 'end' })
        },
      },
      {
        open: () => openDoubao(request, doubao), ready: { type: 'session.created' },
        results: [
          { type: 'input_audio_buffer.speech_started', item_id: 'one', audio_start_ms: 12 },
          { type: 'input_audio_buffer.speech_stopped', item_id: 'one', audio_end_ms: 79 },
          { type: 'conversation.item.input_audio_transcription.completed', item_id: 'one', transcript: '会议' },
        ],
        done: { type: 'session.closed' }, check(socket: Socket) {
          assert.equal(socket.init.headers['X-Api-Key'], doubao)
          assert.equal(JSON.parse(String(socket.sent[0])).type, 'session.create')
          assert.equal(JSON.parse(String(socket.sent[1])).audio, 'AQI=')
          assert.equal(JSON.parse(String(socket.sent[2])).type, 'session.close')
        },
      },
    ]
    for (const fixture of cases) {
      const connected = fixture.open()
      const socket = sockets.at(-1)!
      socket.open()
      socket.receive(fixture.ready)
      const stream = await connected
      stream.write(Uint8Array.of(1, 2))
      for (const value of fixture.results) socket.receive(value)
      const end = stream.end()
      socket.receive(fixture.done)
      await end
      const values = []
      for await (const line of stream.segments) values.push(line)
      assert.deepEqual(values, [expected])
      fixture.check(socket)
    }
  } finally {
    globalThis.WebSocket = original
  }
})

test('file recognizers upload local WAV data and preserve timestamps', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'meeting-asr-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const data = Buffer.concat([wavHeader(3200), Buffer.alloc(3200)])
  const path = join(dir, 'sample.wav')
  await writeFile(path, data)
  const fileRequest = { ...request, path }
  const calls: string[] = []
  t.mock.method(globalThis, 'fetch', async (input: string, init: RequestInit) => {
    const url = new URL(input)
    const headers = new Headers(init.headers)
    calls.push(url.pathname)
    if (url.hostname === 'openapi.youdao.com') {
      const fields = init.body as FormData | URLSearchParams
      assert.equal(fields.get('signType'), 'v4')
      const action = url.pathname.split('/').at(-1)
      if (action === 'prepare') return Response.json({ errorCode: '0', result: 'job' })
      assert.equal(fields.get('q'), 'job')
      if (action === 'upload') {
        const uploaded = (fields as FormData).get('file') as Blob
        assert.deepEqual(Buffer.from(await uploaded.arrayBuffer()), data)
      }
      if (action === 'get_progress') return Response.json({ errorCode: '0', result: [{ status: '9' }] })
      if (action === 'get_result') return Response.json({ errorCode: '0', result: [{
        sentence: '会议', word_timestamps: [12], word_timestamps_eds: [79], speaker: 2,
      }] })
      return Response.json({ errorCode: '0', result: null })
    }
    if (url.hostname === 'asr.cloud.tencent.com') {
      assert.ok(headers.get('authorization'))
      assert.deepEqual(Buffer.from(await (init.body as Blob).arrayBuffer()), data)
      return Response.json({ code: 0, flash_result: [{ sentence_list: [{
        text: '会议', start_time: 12, end_time: 79, speaker_id: 2,
      }] }] })
    }
    const body = JSON.parse(String(init.body))
    if (url.hostname.endsWith('maas.aliyuncs.com')) {
      assert.equal(headers.get('authorization'), 'Bearer bailian-key')
      assert.equal(body.input.messages[0].content[0].input_audio.data, `data:audio/wav;base64,${data.toString('base64')}`)
      const output = { sentence: { text: '会议', begin_time: 12, end_time: 79, sentence_end: true } }
      return new Response(`data:${JSON.stringify({ output })}\n\n`, { headers: { 'Content-Type': 'text/event-stream' } })
    }
    assert.equal(url.hostname, 'openspeech.bytedance.com')
    assert.equal(headers.get('X-Api-Resource-Id'), 'volc.bigasr.auc_turbo')
    assert.equal(body.audio.data, data.toString('base64'))
    return Response.json({ result: { utterances: [{ text: '会议', start_time: 12, end_time: 79, additions: { speaker: '2' } }] } },
      { headers: { 'X-Api-Status-Code': '20000000' } })
  })
  assert.deepEqual(await fileBailian(fileRequest, bailian), [expected])
  const withSpeaker = [{ ...expected, speaker: '2' }]
  assert.deepEqual(await fileTencent(fileRequest, tencent), withSpeaker)
  assert.deepEqual(await fileDoubao(fileRequest, doubao), withSpeaker)
  assert.deepEqual(await fileYoudao(fileRequest, youdao), withSpeaker)
  assert.deepEqual(calls.slice(-5), ['prepare', 'upload', 'merge', 'get_progress', 'get_result'].map(name => `/api/audio/${name}`))
  const chunks = []
  for await (const { wav, offsetMs, durationMs } of wavChunks(path, 40, request.signal)) {
    const header = Buffer.from(await wav.slice(0, 44).arrayBuffer())
    chunks.push([offsetMs, durationMs, header.readUInt32LE(40)])
  }
  assert.deepEqual(chunks, [[0, 40, 1280], [40, 40, 1280], [80, 20, 640]])
})
