import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { installProxyFromEnvironment } from '@deepseek-ai/dsh-http-proxy'
import { XaiProvider, XAI_PROVIDER_ID } from '@deepseek-ai/dsh-asr-xai'

let seen: string[] = []
let proxy: Server
let proxyUrl: string

beforeAll(async () => {
  proxy = createServer((request, response) => {
    seen.push(`REQ ${request.url ?? ''}`)
    response.writeHead(502); response.end('fake-proxy')
  })
  proxy.on('connect', (request, socket) => {
    seen.push(`CONNECT ${request.url ?? ''}`)
    socket.write('HTTP/1.1 502 Bad Gateway\r\n\r\n'); socket.end()
  })
  const a = await new Promise<AddressInfo>((r) => { proxy.listen(0, '127.0.0.1', () => { r(proxy.address() as AddressInfo) }) })
  proxyUrl = `http://127.0.0.1:${String(a.port)}`
})
afterAll(async () => { await new Promise<void>((r) => { proxy.close(() => { r() }) }) })

/** The launch environment of a user who exported one proxy for both schemes. */
function proxyEnv(): { get(name: string): { value: string } | undefined } {
  return { get: name => (name === 'HTTP_PROXY' || name === 'HTTPS_PROXY' ? { value: proxyUrl } : undefined) }
}
async function observe(run: () => Promise<unknown>): Promise<string[]> {
  seen = []
  const dispose = await installProxyFromEnvironment(proxyEnv(), () => undefined)
  try { await run().catch(() => undefined) } finally { await dispose() }
  return seen
}

describe('xai egress', () => {
  it('tunnels the vendor WebSocket through the proxy', async () => {
    const provider = new XaiProvider({
      id: XAI_PROVIDER_ID, credentialRef: 'TEST_KEY', endpoint: 'wss://xai-probe.invalid/stt', model: 'grok-voice-transcribe-2.0', endpointingMs: 400,
      connectTimeoutMs: 2000, endTimeoutMs: 100, resolveApiKey: () => Promise.resolve('probe'),
    })
    expect(await observe(() => provider.open({ diarize: false, signal: new AbortController().signal })))
      .toEqual(['CONNECT xai-probe.invalid:443'])
  })
})
