import { afterEach, describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import { WebSocketServer, type WebSocket as ServerSocket } from 'ws'
import AsrRegistry, { asrProviderId, type AsrSegment } from '@deepseek-ai/dsh-asr'
import { ASSEMBLYAI_PROVIDER_ID, AssemblyAiProvider, Config, apply, decodeAssemblyAi, inject, name } from '@deepseek-ai/dsh-asr-assemblyai'

const servers: WebSocketServer[] = []
afterEach(async () => {
  await Promise.all(servers.splice(0).map(server => new Promise<void>((resolve) => { server.close(() => { resolve() }) })))
})

type VendorEvent = { type: 'open' } | { type: 'text'; text: string } | { type: 'binary'; bytes: number }

/** A vendor recording the connect request and answering scripted frames. */
interface Vendor { url: string; requests: { url: string; headers: Record<string, unknown> }[] }

function fakeVendor(script: (socket: ServerSocket, event: VendorEvent) => void): Promise<Vendor> {
  const wss = new WebSocketServer({ port: 0, host: '127.0.0.1' })
  servers.push(wss)
  const requests: { url: string; headers: Record<string, unknown> }[] = []
  wss.on('connection', (socket, request) => {
    requests.push({ url: request.url ?? '', headers: { ...request.headers } })
    socket.on('message', (data, isBinary) => {
      script(socket, isBinary ? { type: 'binary', bytes: (data as Buffer).byteLength } : { type: 'text', text: (data as Buffer).toString('utf8') })
    })
    script(socket, { type: 'open' })
  })
  return new Promise((resolve) => {
    wss.on('listening', () => {
      const address = wss.address()
      const port = typeof address === 'object' && address !== null ? address.port : 0
      resolve({ url: `ws://127.0.0.1:${String(port)}/v3/ws`, requests })
    })
  })
}

async function collect(segments: AsyncIterable<AsrSegment>): Promise<AsrSegment[]> {
  const out: AsrSegment[] = []
  for await (const item of segments) out.push(item)
  return out
}

describe('decodeAssemblyAi', () => {
  it('maps Begin, Turn, Termination, and Error frames', () => {
    expect(decodeAssemblyAi({ type: 'Begin', id: 'x' })).toEqual([{ kind: 'ready' }])
    expect(decodeAssemblyAi({ type: 'Termination' })).toEqual([{ kind: 'finished' }])
    expect(decodeAssemblyAi({ type: 'Error', error: 'bad key' })).toEqual([{ kind: 'error', message: 'bad key' }])
    expect(decodeAssemblyAi({ type: 'Error' })).toEqual([{ kind: 'error', message: 'AssemblyAI reported an error' }])
    expect(decodeAssemblyAi({ type: 'Other' })).toEqual([])
    expect(decodeAssemblyAi('nope')).toEqual([])
  })

  it('emits partial turns as non-final and end-of-turn utterances as final with the turn speaker', () => {
    expect(decodeAssemblyAi({
      type: 'Turn', turn_order: 0, end_of_turn: false, transcript: 'hello th', speaker_label: 'A',
      words: [{ text: 'hello', start: 100, end: 400, speaker: 'A' }],
    })).toEqual([{ kind: 'segment', segment: { text: 'hello th', speaker: 'A', startMs: 100, endMs: 400, final: false } }])
    expect(decodeAssemblyAi({
      type: 'Turn', turn_order: 0, end_of_turn: true, transcript: 'hello there', utterance: 'Hello there.', speaker_label: 'A',
      words: [{ text: 'hello', start: 100, end: 400, speaker: 'A' }, { text: 'there', start: 400, end: 700, speaker: 'A' }],
    })).toEqual([{ kind: 'segment', segment: { text: 'Hello there.', speaker: 'A', startMs: 100, endMs: 700, final: true } }])
    expect(decodeAssemblyAi({ type: 'Turn', turn_order: 1, end_of_turn: true, transcript: '  ' })).toEqual([])
    expect(decodeAssemblyAi({ type: 'Turn', turn_order: 1, end_of_turn: false, transcript: 'x' }))
      .toEqual([{ kind: 'segment', segment: { text: 'x', startMs: 0, endMs: 0, final: false } }])
    expect(decodeAssemblyAi({ type: 'Turn', turn_order: 1, end_of_turn: true, transcript: 'x', words: [{ text: 'x', start: 5, end: 9 }] }))
      .toEqual([{ kind: 'segment', segment: { text: 'x', startMs: 5, endMs: 9, final: true } }])
  })

  it('splits a final turn spanning several speakers by word speaker', () => {
    expect(decodeAssemblyAi({
      type: 'Turn', turn_order: 2, end_of_turn: true, transcript: 'yes no',
      words: [{ text: 'yes', start: 0, end: 100, speaker: 'A' }, { text: 'no', start: 200, end: 300, speaker: 'B' }],
    })).toEqual([
      { kind: 'segment', segment: { text: 'yes', speaker: 'A', startMs: 0, endMs: 100, final: true } },
      { kind: 'segment', segment: { text: 'no', speaker: 'B', startMs: 200, endMs: 300, final: true } },
    ])
  })
})

describe('AssemblyAiProvider', () => {
  it('connects with the key header and query configuration, streams turns, and terminates', async () => {
    const vendor = await fakeVendor((socket, event) => {
      if (event.type === 'open') socket.send(JSON.stringify({ type: 'Begin', id: 's1' }))
      if (event.type === 'binary') socket.send(JSON.stringify({ type: 'Turn', turn_order: 0, end_of_turn: true, transcript: 'hi', words: [{ text: 'hi', start: 0, end: 200, speaker: 'A' }] }))
      if (event.type === 'text' && event.text.includes('Terminate')) socket.send(JSON.stringify({ type: 'Termination' }))
    })
    const provider = new AssemblyAiProvider({
      id: ASSEMBLYAI_PROVIDER_ID, credentialRef: 'TEST_KEY', endpoint: vendor.url, speechModel: 'universal-3-5-pro', mode: 'max_accuracy',
      connectTimeoutMs: 2000, endTimeoutMs: 2000, resolveApiKey: () => Promise.resolve('key-1'),
    })
    const stream = await provider.open({ diarize: true, language: 'en', signal: new AbortController().signal })
    stream.write(new Uint8Array(320))
    await stream.end()
    expect(await collect(stream.segments)).toEqual([{ text: 'hi', speaker: 'A', startMs: 0, endMs: 200, final: true }])
    const request = vendor.requests[0]
    expect(request?.headers['authorization']).toBe('key-1')
    const url = new URL(request?.url ?? '', 'ws://x')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      speech_model: 'universal-3-5-pro', mode: 'max_accuracy', encoding: 'pcm_s16le', sample_rate: '16000',
      speaker_labels: 'true', session_heartbeat: 'true', language_codes: '["en"]',
    })
  })

  it('omits language codes and disables speaker labels when asked', async () => {
    const vendor = await fakeVendor((socket, event) => {
      if (event.type === 'open') socket.send(JSON.stringify({ type: 'Begin', id: 's2' }))
    })
    const provider = new AssemblyAiProvider({
      id: ASSEMBLYAI_PROVIDER_ID, credentialRef: 'TEST_KEY', endpoint: vendor.url, speechModel: 'universal-3-5-pro', mode: 'balanced',
      connectTimeoutMs: 2000, endTimeoutMs: 50, resolveApiKey: () => Promise.resolve('key-2'),
    })
    const stream = await provider.open({ diarize: false, signal: new AbortController().signal })
    await stream.end()
    const url = new URL(vendor.requests[0]?.url ?? '', 'ws://x')
    expect(url.searchParams.get('speaker_labels')).toBe('false')
    expect(url.searchParams.has('language_codes')).toBe(false)
  })
})

describe('plugin', () => {
  it('registers the provider on ctx.asr with defaulted config and removes it on dispose', async () => {
    const ctx = new Context()
    await ctx.plugin(AsrRegistry)
    expect(name).toBe('asr-assemblyai')
    expect(inject).toEqual(['asr'])
    expect(Config({} as unknown as Config).apiKeyEnv).toBe('ASSEMBLYAI_API_KEY')
    const config = Config({ apiKeyEnv: 'DSH_TEST_MISSING_ASR_KEY' } as unknown as Config)
    expect(config.endpoint).toBe('wss://streaming.assemblyai.com/v3/ws')
    const fiber = await ctx.plugin({ name, inject, apply }, config)
    expect(ctx.asr.list()).toEqual([{ id: asrProviderId('assemblyai'), label: 'AssemblyAI Universal-3.6 Pro Realtime', fileLabel: 'AssemblyAI Universal-3.6 Pro', credentialRef: 'DSH_TEST_MISSING_ASR_KEY' }])
    await expect(ctx.asr.get(ASSEMBLYAI_PROVIDER_ID).open({ diarize: false, signal: new AbortController().signal }))
      .rejects.toThrow('DSH_TEST_MISSING_ASR_KEY')
    await fiber.dispose()
    expect(ctx.asr.list()).toEqual([])
  })
})
