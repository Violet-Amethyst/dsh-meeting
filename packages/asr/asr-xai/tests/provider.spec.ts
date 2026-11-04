import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import { WebSocketServer, type WebSocket as ServerSocket } from 'ws'
import AsrRegistry, { asrProviderId, type AsrSegment } from '@deepseek-ai/dsh-asr'
import { XAI_PROVIDER_ID, XaiProvider, Config, apply, decodeXai, inject, name } from '@deepseek-ai/dsh-asr-xai'

const servers: WebSocketServer[] = []
const httpServers: Server[] = []
afterEach(async () => {
  await Promise.all(servers.splice(0).map(server => new Promise<void>((resolve) => { server.close(() => { resolve() }) })))
  await Promise.all(httpServers.splice(0).map(server => new Promise<void>((resolve) => { server.close(() => { resolve() }) })))
})

/** A fake xAI Management API answering one scripted response for every request it sees. */
interface SeenRequest { url: string; authorization: string | undefined }

function fakeManagementApi(respond: (req: SeenRequest) => { status: number; body: unknown }): Promise<string> {
  const requests: { url: string; authorization: string | undefined }[] = []
  const server = createServer((req, res) => {
    const seen = { url: req.url ?? '', authorization: req.headers.authorization }
    requests.push(seen)
    const { status, body } = respond(seen)
    res.writeHead(status, { 'content-type': 'application/json' })
    res.end(JSON.stringify(body))
  })
  httpServers.push(server)
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address() as AddressInfo
      resolve(`http://127.0.0.1:${String(address.port)}`)
    })
  })
}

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
      resolve({ url: `ws://127.0.0.1:${String(port)}/v1/stt`, requests })
    })
  })
}

async function collect(segments: AsyncIterable<AsrSegment>): Promise<AsrSegment[]> {
  const out: AsrSegment[] = []
  for await (const item of segments) out.push(item)
  return out
}
describe('decodeXai', () => {
  it('maps created, partial, done, and error events', () => {
    expect(decodeXai({ type: 'transcript.created' })).toEqual([{ kind: 'ready' }])
    expect(decodeXai({ type: 'transcript.done', text: 'all', duration: 3 })).toEqual([{ kind: 'finished' }])
    expect(decodeXai({ type: 'error', message: 'nope' })).toEqual([{ kind: 'error', message: 'nope' }])
    expect(decodeXai({ type: 'error' })).toEqual([{ kind: 'error', message: 'xAI reported an error' }])
    expect(decodeXai({ type: 'other' })).toEqual([])
    expect(decodeXai(null)).toEqual([])
  })

  it('treats interim and chunk-final events as partial and utterance-final events as final, in milliseconds', () => {
    expect(decodeXai({ type: 'transcript.partial', text: 'hel', is_final: false, speech_final: false, start: 0.5, duration: 0.25 }))
      .toEqual([{ kind: 'segment', segment: { text: 'hel', startMs: 500, endMs: 750, final: false } }])
    expect(decodeXai({ type: 'transcript.partial', text: 'hello', is_final: true, speech_final: false, start: 0.5, words: [{ text: 'hello', start: 0.5, end: 0.9, speaker: 0 }] }))
      .toEqual([{ kind: 'segment', segment: { text: 'hello', speaker: '0', startMs: 500, endMs: 900, final: false } }])
    expect(decodeXai({ type: 'transcript.partial', text: 'hello there', is_final: true, speech_final: true, start: 0.5, duration: 1, words: [{ text: 'hello', start: 0.5, end: 0.9, speaker: 0 }, { text: 'there', start: 1, end: 1.5, speaker: 0 }] }))
      .toEqual([{ kind: 'segment', segment: { text: 'hello there', speaker: '0', startMs: 500, endMs: 1500, final: true } }])
    expect(decodeXai({ type: 'transcript.partial', text: '', is_final: true, speech_final: true })).toEqual([])
    expect(decodeXai({ type: 'transcript.partial' })).toEqual([])
    expect(decodeXai({ type: 'transcript.partial', text: 'no times' }))
      .toEqual([{ kind: 'segment', segment: { text: 'no times', startMs: 0, endMs: 0, final: false } }])
    expect(decodeXai({ type: 'transcript.partial', text: 'w', words: [{ text: 'w', start: 1, end: 2 }] }))
      .toEqual([{ kind: 'segment', segment: { text: 'w', startMs: 0, endMs: 2000, final: false } }])
  })

  it('splits a final utterance across speakers by word', () => {
    expect(decodeXai({
      type: 'transcript.partial', text: 'yes no', is_final: true, speech_final: true, start: 0, duration: 0.3,
      words: [{ text: 'yes', start: 0, end: 0.1, speaker: 1 }, { text: 'no', start: 0.2, end: 0.3, speaker: 2 }],
    })).toEqual([
      { kind: 'segment', segment: { text: 'yes', speaker: '1', startMs: 0, endMs: 100, final: true } },
      { kind: 'segment', segment: { text: 'no', speaker: '2', startMs: 200, endMs: 300, final: true } },
    ])
  })
})

describe('XaiProvider', () => {
  it('waits for transcript.created, sends bearer auth and query configuration, and ends with audio.done', async () => {
    const vendor = await fakeVendor((socket, event) => {
      if (event.type === 'open') socket.send(JSON.stringify({ type: 'transcript.created' }))
      if (event.type === 'binary') socket.send(JSON.stringify({ type: 'transcript.partial', text: 'hi', is_final: true, speech_final: true, start: 0, duration: 0.2 }))
      if (event.type === 'text' && event.text.includes('audio.done')) socket.send(JSON.stringify({ type: 'transcript.done', text: 'hi', duration: 0.2 }))
    })
    const provider = new XaiProvider({
      id: XAI_PROVIDER_ID, credentialRef: 'TEST_KEY', endpoint: vendor.url, model: 'grok-voice-transcribe-2.0', endpointingMs: 400,
      connectTimeoutMs: 2000, endTimeoutMs: 2000, resolveApiKey: () => Promise.resolve('xk'),
    })
    const stream = await provider.open({ diarize: true, language: 'en', signal: new AbortController().signal })
    stream.write(new Uint8Array(320))
    await stream.end()
    expect(await collect(stream.segments)).toEqual([{ text: 'hi', startMs: 0, endMs: 200, final: true }])
    const request = vendor.requests[0]
    expect(request?.headers['authorization']).toBe('Bearer xk')
    expect(Object.fromEntries(new URL(request?.url ?? '', 'ws://x').searchParams)).toEqual({
      model: 'grok-voice-transcribe-2.0', encoding: 'pcm', sample_rate: '16000', interim_results: 'true',
      endpointing: '400', diarize: 'true', language: 'en',
    })
  })

  it('omits the language and disables diarization when asked', async () => {
    const vendor = await fakeVendor((socket, event) => {
      if (event.type === 'open') socket.send(JSON.stringify({ type: 'transcript.created' }))
    })
    const provider = new XaiProvider({
      id: XAI_PROVIDER_ID, credentialRef: 'TEST_KEY', endpoint: vendor.url, model: 'grok-voice-transcribe-2.0', endpointingMs: 400,
      connectTimeoutMs: 2000, endTimeoutMs: 50, resolveApiKey: () => Promise.resolve('xk'),
    })
    const stream = await provider.open({ diarize: false, signal: new AbortController().signal })
    await stream.end()
    const url = new URL(vendor.requests[0]?.url ?? '', 'ws://x')
    expect(url.searchParams.get('diarize')).toBe('false')
    expect(url.searchParams.has('language')).toBe(false)
  })
})

describe('XaiProvider.getBalance', () => {
  function baseOptions() {
    return {
      id: XAI_PROVIDER_ID, credentialRef: 'TEST_KEY', endpoint: 'ws://unused.invalid', model: 'grok-voice-transcribe-2.0',
      endpointingMs: 400, connectTimeoutMs: 2000, endTimeoutMs: 2000, resolveApiKey: () => Promise.resolve('xk'),
    }
  }

  it('returns null when the management capability is not configured', async () => {
    const provider = new XaiProvider(baseOptions())
    expect(await provider.getBalance()).toBeNull()
  })

  it('fetches the team balance with a bearer management key and inverts the ledger total into remaining credit', async () => {
    const seen: { url: string; authorization: string | undefined }[] = []
    // Real shape from xAI's own docs example: one successful $10 purchase, no spend yet.
    const base = await fakeManagementApi((req) => {
      seen.push(req)
      return {
        status: 200,
        body: {
          changes: [{ teamId: 'team one', changeOrigin: 'PURCHASE', topupStatus: 'SUCCEEDED', amount: { val: '-1000' } }],
          total: { val: '-1000' },
        },
      }
    })
    const provider = new XaiProvider({
      ...baseOptions(), managementEndpoint: base, teamId: 'team one', resolveManagementKey: () => Promise.resolve('mgmt-key'),
    })
    expect(await provider.getBalance()).toEqual({ amount: 10, currency: 'usd' })
    expect(seen).toEqual([{ url: '/v1/billing/teams/team%20one/prepaid/balance', authorization: 'Bearer mgmt-key' }])
  })

  it('reports a negative remaining balance once spend has exceeded purchases', async () => {
    const base = await fakeManagementApi(() => ({ status: 200, body: { changes: [], total: { val: '250' } } }))
    const provider = new XaiProvider({
      ...baseOptions(), managementEndpoint: base, teamId: 'team-1', resolveManagementKey: () => Promise.resolve('mgmt-key'),
    })
    expect(await provider.getBalance()).toEqual({ amount: -2.5, currency: 'usd' })
  })

  it('defaults amount to zero when the vendor response omits total', async () => {
    const base = await fakeManagementApi(() => ({ status: 200, body: {} }))
    const provider = new XaiProvider({
      ...baseOptions(), managementEndpoint: base, teamId: 'team-1', resolveManagementKey: () => Promise.resolve('mgmt-key'),
    })
    expect(await provider.getBalance()).toEqual({ amount: 0, currency: 'usd' })
  })

  it('defaults to the real xAI Management API host when no override is given', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ total: { val: '-300' } }), { status: 200 }))
    try {
      const provider = new XaiProvider({ ...baseOptions(), teamId: 'team-1', resolveManagementKey: () => Promise.resolve('mgmt-key') })
      expect(await provider.getBalance()).toEqual({ amount: 3, currency: 'usd' })
      expect(fetchSpy).toHaveBeenCalledWith('https://management-api.x.ai/v1/billing/teams/team-1/prepaid/balance', { headers: { Authorization: 'Bearer mgmt-key' } })
    } finally {
      fetchSpy.mockRestore()
    }
  })

  it('rejects on a non-2xx response from the Management API', async () => {
    const base = await fakeManagementApi(() => ({ status: 401, body: { error: 'bad key' } }))
    const provider = new XaiProvider({
      ...baseOptions(), managementEndpoint: base, teamId: 'team-1', resolveManagementKey: () => Promise.resolve('mgmt-key'),
    })
    await expect(provider.getBalance()).rejects.toThrow('401')
  })
})

describe('plugin', () => {
  it('registers the provider on ctx.asr with defaulted config and removes it on dispose', async () => {
    const ctx = new Context()
    await ctx.plugin(AsrRegistry)
    expect(name).toBe('asr-xai')
    expect(inject).toEqual(['asr'])
    expect(Config({} as unknown as Config).apiKeyEnv).toBe('XAI_API_KEY')
    const config = Config({ apiKeyEnv: 'DSH_TEST_MISSING_ASR_KEY' } as unknown as Config)
    expect(config.endpoint).toBe('wss://api.x.ai/v1/stt')
    const fiber = await ctx.plugin({ name, inject, apply }, config)
    expect(ctx.asr.list()).toEqual([{ id: asrProviderId('xai'), label: 'xAI Grok Voice Transcribe', fileLabel: 'xAI Grok Speech-to-Text', credentialRef: 'DSH_TEST_MISSING_ASR_KEY' }])
    await expect(ctx.asr.get(XAI_PROVIDER_ID).open({ diarize: false, signal: new AbortController().signal }))
      .rejects.toThrow('DSH_TEST_MISSING_ASR_KEY')
    await fiber.dispose()
    expect(ctx.asr.list()).toEqual([])
  })

  it('leaves getBalance unconfigured (returns null) when managementKeyEnv/teamId are both omitted', async () => {
    const ctx = new Context()
    await ctx.plugin(AsrRegistry)
    const config = Config({ apiKeyEnv: 'DSH_TEST_MISSING_ASR_KEY' } as unknown as Config)
    await ctx.plugin({ name, inject, apply }, config)
    await expect(ctx.asr.get(XAI_PROVIDER_ID).getBalance?.()).resolves.toBeNull()
  })

  it('wires resolveManagementKey/teamId through to the provider when both are configured', async () => {
    const ctx = new Context()
    await ctx.plugin(AsrRegistry)
    const config = Config({
      apiKeyEnv: 'DSH_TEST_MISSING_ASR_KEY', managementKeyEnv: 'DSH_TEST_MISSING_XAI_MGMT_KEY', teamId: 'team-1',
    } as unknown as Config)
    await ctx.plugin({ name, inject, apply }, config)
    await expect(ctx.asr.get(XAI_PROVIDER_ID).getBalance?.()).rejects.toThrow('DSH_TEST_MISSING_XAI_MGMT_KEY')
  })

  it('throws at load when only one of managementKeyEnv/teamId is configured', async () => {
    const ctx = new Context()
    await ctx.plugin(AsrRegistry)
    const missingTeamId = Config({ apiKeyEnv: 'K', managementKeyEnv: 'DSH_TEST_MGMT_KEY' } as unknown as Config)
    await expect(ctx.plugin({ name, inject, apply }, missingTeamId)).rejects.toThrow('managementKeyEnv and teamId must both be set or both omitted')
    const missingKeyEnv = Config({ apiKeyEnv: 'K', teamId: 'team-1' } as unknown as Config)
    await expect(ctx.plugin({ name, inject, apply }, missingKeyEnv)).rejects.toThrow('managementKeyEnv and teamId must both be set or both omitted')
  })
})
