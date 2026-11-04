/** Meeting lifecycle, speaker labelling, logged events, follow frames, and the audio-only-while-recording rule. */
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { createServer, type Server } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { AddressInfo } from 'node:net'
import type { Duplex } from 'node:stream'
import { afterEach, describe, expect, it, vi } from 'vitest'
import WebSocket from 'ws'
import { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type { AsrProvider, AsrSegment, AsrStream } from '@deepseek-ai/dsh-asr'
import type { VoiceprintProvider } from '@deepseek-ai/dsh-voiceprint'
import type { Mock } from 'vitest'
import { AsrSegmentQueue, asrProviderId } from '@deepseek-ai/dsh-asr'
import type { SessionEvent, SessionId } from '@deepseek-ai/dsh-session'
import { remoteErrorOf } from '@deepseek-ai/dsh-typert-protocol'
import {
  MEETING_RECORDING_PATH, MeetingController, meetingProjection, type Config, type MeetingFrame, type MeetingId, type MeetingProjectionState,
} from '@deepseek-ai/dsh-api-meeting-controller'
import { RecordingStore } from '../src/recorder.ts'

const roots: Context[] = []
const servers: Server[] = []
const tempDirs: string[] = []
afterEach(async () => {
  await Promise.all(roots.splice(0).map(ctx => ctx.fiber.dispose()))
  await Promise.all(servers.splice(0).map(server => new Promise<void>((resolve) => { server.close(() => { resolve() }) })))
  await Promise.all(tempDirs.splice(0).map(dir => rm(dir, { recursive: true, force: true })))
})

/** A per-test meetings root, removed after the test. */
async function meetingsRoot(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-meetings-'))
  tempDirs.push(dir)
  return dir
}

const config: Config = {
  defaultProvider: 'fake', defaultLanguage: 'en', maxFrameBytes: 4096, maxBufferedBytes: 100_000, contextMaxChars: 5000,
  micVerificationRetentionMs: 30_000, recordAudio: false,
  // Never created: tests that do not record must not read the user's harness home.
  meetingsRoot: join(tmpdir(), `dsh-meetings-unused-${String(process.pid)}`),
}
const signal = (): AbortSignal => new AbortController().signal
const settle = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 5))

/** A provider whose streams the test feeds by hand. */
class FakeStream implements AsrStream {
  readonly queue = new AsrSegmentQueue()
  readonly written: number[] = []
  ended = false
  write(pcm16: Uint8Array): void { this.written.push(pcm16.byteLength) }
  end(): Promise<void> { this.ended = true; this.queue.finish(); return Promise.resolve() }
  get segments(): AsyncIterable<AsrSegment> { return this.queue }
}

function fakeProvider(fail: boolean | 'plain' = false, abortMode: 'finish' | 'fail' = 'finish'): AsrProvider & { streams: FakeStream[]; requests: unknown[] } {
  const streams: FakeStream[] = []
  const requests: unknown[] = []
  return {
    id: asrProviderId('fake'), label: 'Fake', credentialRef: 'FAKE_KEY', streams, requests,
    open: (request) => {
      requests.push({ language: request.language, diarize: request.diarize })
      // A vendor SDK may reject with a bare string; the controller must still report it.
      // eslint-disable-next-line prefer-promise-reject-errors
      if (fail && request.diarize) return Promise.reject(fail === 'plain' ? 'no key' : new Error('no key'))
      const stream = new FakeStream()
      request.signal.addEventListener('abort', () => {
        if (abortMode === 'fail') stream.queue.fail(new Error('aborted'))
        else stream.queue.finish()
      }, { once: true })
      streams.push(stream)
      return Promise.resolve(stream)
    },
  }
}

/** In-memory stand-in for `ctx.storageDomain`, holding exactly the `voiceprint` domain's one table. */
function fakeStorageDomain(): { open: ReturnType<typeof vi.fn>; profiles: Map<string, unknown> } {
  const profiles = new Map<string, unknown>()
  const domain = {
    name: 'voiceprint',
    table: () => ({
      get: (key: string) => profiles.get(key),
      put: (key: string, value: unknown) => { profiles.set(key, value); return Promise.resolve() },
    }),
    close: () => Promise.resolve(),
  }
  return { open: vi.fn(() => Promise.resolve(domain)), profiles }
}

/** In-memory stand-in for `ctx.voiceprint`, with one provider whose match outcome the test controls. */
interface FakeVoiceprintProvider {
  readonly id: string
  readonly label: string
  readonly enroll: Mock<VoiceprintProvider['enroll']>
  readonly match: Mock<VoiceprintProvider['match']>
}

function fakeVoiceprintRegistry(isMatch: () => boolean): {
  registry: { get: Mock<(id: string) => FakeVoiceprintProvider>; list: () => unknown[] }
  provider: FakeVoiceprintProvider
} {
  const provider: FakeVoiceprintProvider = {
    id: 'fake-vp', label: 'Fake VP',
    enroll: vi.fn<VoiceprintProvider['enroll']>(() => Promise.resolve([1, 0, 0])),
    match: vi.fn<VoiceprintProvider['match']>(() => Promise.resolve({ isMatch: isMatch(), score: isMatch() ? 0.9 : 0.1 })),
  }
  const registry = {
    get: vi.fn((id: string) => {
      if (id !== provider.id) throw new Error(`Voiceprint provider "${id}" is not registered`)
      return provider
    }),
    list: () => [{ id: provider.id, label: provider.label }],
  }
  return { registry, provider }
}

interface Bench {
  ctx: Context
  controller: MeetingController
  provider: ReturnType<typeof fakeProvider>
  events: SessionEvent[]
  agent: Agent
  /** Disposes the Agent's plugin scope, as Session disposal does. */
  disposeOwner: () => Promise<void>
  systemPrompt: { context: ReturnType<typeof vi.fn> }
  webServer: { registerUpgrade: ReturnType<typeof vi.fn>; rejectUpgrade: ReturnType<typeof vi.fn> }
  connection: { requestRejection: ReturnType<typeof vi.fn>; fetch: { register: ReturnType<typeof vi.fn> } }
}

interface BenchVoice {
  registry: ReturnType<typeof fakeVoiceprintRegistry>['registry']
  provider: ReturnType<typeof fakeVoiceprintRegistry>['provider']
  storageDomain: ReturnType<typeof fakeStorageDomain>
}

/** Bench wiring for a fake voiceprint registry and storage domain. */
function voiceOf(registry: ReturnType<typeof fakeVoiceprintRegistry>, storageDomain: ReturnType<typeof fakeStorageDomain>): BenchVoice {
  return { registry: registry.registry, provider: registry.provider, storageDomain }
}

async function bench(overrides: Partial<Config> = {}, provider = fakeProvider(), voice?: BenchVoice): Promise<Bench> {
  const ctx = new Context()
  roots.push(ctx)
  const events: SessionEvent[] = []
  let seq = 0
  const fold = (): MeetingProjectionState =>
    events.reduce((state, event) => meetingProjection.apply(state, event), meetingProjection.init({} as never, 0 as never))
  ctx.provide('asr', {
    list: () => [{ id: provider.id, label: provider.label, credentialRef: provider.credentialRef }],
    get: (id: string) => { if (id !== provider.id) throw new Error(`ASR provider "${id}" is not registered`); return provider },
  } as never)
  ctx.provide('sessionProjections', { register: vi.fn(), stateOf: () => fold() } as never)
  const systemPrompt = { context: vi.fn(), getContextOrder: () => 130 }
  ctx.provide('systemPrompt', systemPrompt as never)
  const webServer = {
    registerUpgrade: vi.fn(() => () => {}),
    rejectUpgrade: vi.fn((socket: Duplex, status: 401 | 403) => { socket.end(`HTTP/1.1 ${String(status)} refused\r\nConnection: close\r\n\r\n`) }),
  }
  ctx.provide('webServer', webServer as never)
  const connection = { requestRejection: vi.fn(() => undefined), fetch: { register: vi.fn(() => async () => {}) } }
  ctx.provide('connection', connection as never)
  if (voice !== undefined) {
    ctx.provide('voiceprint', voice.registry as never)
    ctx.provide('storageDomain', voice.storageDomain as never)
  }
  const controller = new MeetingController(ctx, { ...config, ...overrides })
  let ownerCtx = ctx
  const fork = await ctx.plugin((child: Context) => { ownerCtx = child })
  await settle()
  const agent = {
    id: 'session-1' as SessionId, ctx: ownerCtx,
    session: {
      id: 'session-1' as SessionId, header: {},
      append: (type: string, data: unknown) => {
        const event = { type, seq: ++seq, time: 1000 + seq, data } as unknown as SessionEvent
        events.push(event)
        return event
      },
    },
  } as unknown as Agent
  return { ctx, controller, provider, events, agent, disposeOwner: () => fork.dispose(), systemPrompt, webServer, connection }
}

async function frames(controller: MeetingController, agent: Agent, count: number, abort = new AbortController()): Promise<MeetingFrame[]> {
  const seen: MeetingFrame[] = []
  for await (const frame of controller.follow(agent, abort.signal)) {
    seen.push(frame)
    if (seen.length >= count) break
  }
  return seen
}

describe('MeetingController', () => {
  it('reserves a Session while starting and cancels its pending start on disposal', async () => {
    const provider = fakeProvider()
    const opening = vi.fn<AsrProvider['open']>(request => new Promise((_resolve, reject) => {
      request.signal.addEventListener('abort', () => { reject(new Error('opening cancelled')) }, { once: true })
    }))
    provider.open = opening
    const { controller, agent, disposeOwner, events } = await bench({}, provider)
    const request = { provider: 'fake', sources: { mic: true, others: false } }
    await expect(controller.start(agent, request, AbortSignal.abort(new Error('already cancelled')))).rejects.toThrow('already cancelled')
    expect(opening).not.toHaveBeenCalled()
    const starting = controller.start(agent, request, signal())
    const rejected = expect(starting).rejects.toThrow('opening cancelled')
    await expect(controller.start(agent, request, signal())).rejects.toThrow('already starting')
    expect(opening).toHaveBeenCalledOnce()
    await disposeOwner()
    await rejected
    expect(events).toEqual([])
  })

  it('refuses a start while the Session is flushing its disposal', async () => {
    const { controller, agent, disposeOwner } = await bench()
    await controller.start(agent, { provider: 'fake', sources: { mic: true, others: false } }, signal())
    const append = agent.session.append.bind(agent.session)
    let rejection: Promise<unknown> | undefined
    vi.spyOn(agent.session, 'append').mockImplementation((...args) => {
      if (args[0] === 'meeting/stop') {
        rejection = controller.start(agent, { provider: 'fake', sources: { mic: true, others: false } }, signal()).catch((error: unknown) => error)
      }
      return Reflect.apply(append, agent.session, args) as ReturnType<typeof append>
    })
    await disposeOwner()
    expect(await rejection).toMatchObject({ message: 'Meeting Session is closing' })
  })

  it('aborts a connecting sibling immediately when another channel refuses', async () => {
    const provider = fakeProvider()
    provider.open = request => request.diarize
      ? Promise.reject(new Error('remote refused'))
      : new Promise((_resolve, reject) => { request.signal.addEventListener('abort', () => { reject(new Error('sibling cancelled')) }, { once: true }) })
    const { controller, agent, events } = await bench({}, provider)
    await expect(controller.start(agent, { provider: 'fake', sources: { mic: true, others: true } }, signal()))
      .rejects.toMatchObject({ message: 'remote refused', details: { source: 'others' } })
    expect(events).toEqual([])
  })

  it('records an error and releases both streams when ending a provider rejects', async () => {
    const { controller, agent, provider, events } = await bench()
    const info = await controller.start(agent, { provider: 'fake', sources: { mic: true, others: true } }, signal())
    provider.streams[0]!.end = () => Promise.reject(new Error('flush failed'))
    const stopped = await controller.stop(agent, info.id)
    expect(stopped).toMatchObject({ phase: 'stopped', stopReason: 'error', error: 'flush failed' })
    expect(events.at(-1)).toMatchObject({ type: 'meeting/stop', data: { reason: 'error' } })
    await expect(controller.start(agent, { provider: 'fake', sources: { mic: true, others: false } }, signal())).resolves.toMatchObject({ phase: 'recording' })
  })

  it('records a provider error delivered during a user stop', async () => {
    const { controller, agent, provider } = await bench()
    const info = await controller.start(agent, { provider: 'fake', sources: { mic: true, others: false } }, signal())
    const stream = provider.streams[0]!
    stream.end = () => { stream.queue.fail(new Error('final decode failed')); return Promise.resolve() }
    await expect(controller.stop(agent, info.id)).resolves.toMatchObject({ phase: 'stopped', stopReason: 'error', error: 'final decode failed' })
  })

  it('reports a non-Error provider shutdown rejection', async () => {
    const { controller, agent, provider } = await bench()
    const info = await controller.start(agent, { provider: 'fake', sources: { mic: true, others: false } }, signal())
    provider.streams[0]!.end = async () => { throw 'shutdown refused' }
    await expect(controller.stop(agent, info.id)).resolves.toMatchObject({ stopReason: 'error', error: 'shutdown refused' })
  })
  it('describes the environment, registers the projection and the transcript context', async () => {
    const { controller, systemPrompt, webServer } = await bench()
    expect(controller.environment()).toEqual({ providers: [{ id: 'fake', label: 'Fake', credentialRef: 'FAKE_KEY' }], defaultProvider: 'fake', defaultLanguage: 'en' })
    expect(systemPrompt.context).toHaveBeenCalledWith(expect.objectContaining({ name: 'meeting:transcript', order: 130 }))
    expect(webServer.registerUpgrade).toHaveBeenCalledWith(expect.objectContaining({ path: '/api/meeting.audio' }))
    expect((await bench({ defaultLanguage: undefined })).controller.environment()).toEqual({ providers: [{ id: 'fake', label: 'Fake', credentialRef: 'FAKE_KEY' }], defaultProvider: 'fake' })
    await expect(bench({ defaultLanguage: 'not a tag' })).rejects.toThrow('BCP-47')
  })

  it('reports the registered voiceprint provider id in the environment, and omits it when none is mounted', async () => {
    const { registry, provider } = fakeVoiceprintRegistry(() => true)
    const withVoice = await bench({}, fakeProvider(), { registry, provider, storageDomain: fakeStorageDomain() })
    expect(withVoice.controller.environment()).toMatchObject({ voiceprintProviderId: 'fake-vp' })
    const withoutVoice = await bench()
    expect(withoutVoice.controller.environment()).not.toHaveProperty('voiceprintProviderId')
  })

  it('renders the transcript context only for an agent with segments', async () => {
    const { controller, agent, systemPrompt, provider } = await bench()
    const registration = systemPrompt.context.mock.calls[0]?.[0] as { text: (context: { agent?: Agent }) => string }
    const text = registration.text
    expect(text({})).toBe('')
    expect(text({ agent })).toBe('')
    await controller.start(agent, { provider: 'fake', sources: { mic: true, others: false } }, signal())
    provider.streams[0]?.queue.push({ text: 'hello', startMs: 0, endMs: 500, final: true })
    await settle()
    expect(text({ agent })).toContain('[0:00:00] me: hello')
  })

  it('refuses bad requests before opening any provider stream', async () => {
    const { controller, agent, provider } = await bench()
    await expect(controller.start(agent, { provider: 'fake', sources: { mic: false, others: false } }, signal())).rejects.toThrow('at least one audio source')
    await expect(controller.start(agent, { provider: 'fake', language: 'English!', sources: { mic: true, others: false } }, signal())).rejects.toThrow('BCP-47')
    await expect(controller.start(agent, { provider: 'missing', sources: { mic: true, others: false } }, signal())).rejects.toMatchObject({ code: 'meeting/provider-failed', details: { provider: 'missing' } })
    expect(provider.streams).toEqual([])
  })

  it('reports a provider that refuses to open and aborts the sibling stream', async () => {
    const provider = fakeProvider(true)
    const { controller, agent, events } = await bench({}, provider)
    await expect(controller.start(agent, { provider: 'fake', sources: { mic: true, others: true }, language: 'en' }, signal()))
      .rejects.toMatchObject({ code: 'meeting/provider-failed', message: 'no key', details: { provider: 'fake', source: 'others' } })
    expect(events).toEqual([])
    expect(provider.requests).toEqual([{ language: 'en', diarize: false }, { language: 'en', diarize: true }])
    const plain = await bench({}, fakeProvider('plain'))
    await expect(plain.controller.start(plain.agent, { provider: 'fake', sources: { mic: false, others: true } }, signal()))
      .rejects.toMatchObject({ code: 'meeting/provider-failed', message: 'no key' })
  })

  it('records start, labels speakers per source, logs finals, streams partials, and stops on request', async () => {
    const { controller, agent, provider, events } = await bench()
    const following = frames(controller, agent, 6)
    await settle()
    const info = await controller.start(agent, { provider: 'fake', language: 'en', sources: { mic: true, others: true } }, signal())
    expect(info).toMatchObject({ provider: 'fake', providerLabel: 'Fake', language: 'en', phase: 'recording', segments: 0, sources: { mic: true, others: true } })
    expect(events[0]).toMatchObject({ type: 'meeting/start', data: { meetingId: info.id, provider: 'fake', providerLabel: 'Fake', language: 'en' } })
    await expect(controller.start(agent, { provider: 'fake', sources: { mic: true, others: false } }, signal())).rejects.toMatchObject({ code: 'meeting/active', details: { meetingId: info.id } })
    const [mic, others] = provider.streams
    others?.queue.push({ text: 'hel', speaker: 'A', startMs: 0, endMs: 100, final: false })
    others?.queue.push({ text: 'hello', speaker: 'A', startMs: 0, endMs: 300, final: true })
    others?.queue.push({ text: 'hi', speaker: 'B', startMs: 400, endMs: 600, final: true })
    others?.queue.push({ text: 'again', speaker: 'A', startMs: 700, endMs: 900, final: true })
    await settle()
    mic?.queue.push({ text: 'yes', speaker: 'Z', startMs: 0, endMs: 200, final: true })
    await settle()
    expect(events.slice(1).map(event => event.type === 'meeting/segment' ? `${event.data.source}:${event.data.speaker}:${event.data.text}` : event.type))
      .toEqual(['others:S1:hello', 'others:S2:hi', 'others:S1:again', 'mic:me:yes'])
    const seen = await following
    expect(seen[0]).toEqual({ type: 'snapshot', sequence: 1, info: null, partials: [] })
    expect(seen[1]).toMatchObject({ type: 'state', info: { phase: 'recording' } })
    expect(seen[2]).toMatchObject({ type: 'partial', partial: { source: 'others', speaker: 'S1', text: 'hel' } })
    expect(seen[3]).toMatchObject({ type: 'partial', partial: { source: 'others', text: '' } })
    expect(seen[4]).toMatchObject({ type: 'state', info: { segments: 1 } })
    const late = frames(controller, agent, 1)
    expect((await late)[0]).toMatchObject({ type: 'snapshot', info: { id: info.id, segments: 4 }, partials: [] })
    const stopped = await controller.stop(agent, info.id)
    expect(stopped).toMatchObject({ phase: 'stopped', stopReason: 'user', segments: 4 })
    expect(mic?.ended).toBe(true)
    expect(others?.ended).toBe(true)
    expect(events.at(-1)).toMatchObject({ type: 'meeting/stop', data: { meetingId: info.id, reason: 'user', segments: 4 } })
    await expect(controller.stop(agent, info.id)).rejects.toMatchObject({ code: 'meeting/unavailable' })
    await expect(controller.stop(agent, 'other' as MeetingId)).rejects.toMatchObject({ code: 'meeting/unavailable' })
    const next = await controller.start(agent, { provider: 'fake', sources: { mic: true, others: false } }, signal())
    expect(next.id).not.toBe(info.id)
  })

  it('stops with reason error when a provider stream fails, dropping later partials', async () => {
    const { controller, agent, provider, events } = await bench()
    const info = await controller.start(agent, { provider: 'fake', sources: { mic: true, others: true } }, signal())
    provider.streams[1]?.queue.fail(new Error('vendor closed the stream (4005)'))
    await settle()
    expect(events.at(-1)).toMatchObject({ type: 'meeting/stop', data: { meetingId: info.id, reason: 'error', error: 'vendor closed the stream (4005)' } })
    const snapshot = (await frames(controller, agent, 1))[0]
    expect(snapshot).toMatchObject({ type: 'snapshot', info: { phase: 'stopped', stopReason: 'error', error: 'vendor closed the stream (4005)' } })
    provider.streams[0]?.queue.push({ text: 'late', startMs: 0, endMs: 1, final: true })
    await settle()
    expect(events.filter(event => event.type === 'meeting/segment')).toEqual([])
  })

  it('closes an unfinished logged meeting before starting a new one and stops on Session disposal', async () => {
    const { controller, agent, events, disposeOwner } = await bench({}, fakeProvider(false, 'fail'))
    const stale = 'stale' as MeetingId
    events.push({ type: 'meeting/start', seq: 1, time: 1, data: { meetingId: stale, provider: 'fake', providerLabel: 'Fake', sources: { mic: true, others: false } } } as unknown as SessionEvent)
    const info = await controller.start(agent, { provider: 'fake', sources: { mic: true, others: false } }, signal())
    expect(events[1]).toMatchObject({ type: 'meeting/stop', data: { meetingId: stale, reason: 'session-closed', segments: 0 } })
    const follower = frames(controller, agent, 3)
    await settle()
    await disposeOwner()
    expect(events.at(-1)).toMatchObject({ type: 'meeting/stop', data: { meetingId: info.id, reason: 'session-closed' } })
    const seen = await follower
    expect(seen.map(frame => frame.type)).toEqual(['snapshot', 'state', 'state'])
    expect(seen[2]).toMatchObject({ info: { phase: 'stopped', stopReason: 'session-closed' } })
  })

  it('rejects start once the controller is disposed and cancels connecting providers on request abort', async () => {
    const slow: AsrProvider = { id: asrProviderId('fake'), label: 'Fake', credentialRef: 'FAKE_KEY', open: request => new Promise((_resolve, reject) => { request.signal.addEventListener('abort', () => { reject(new Error('cancelled')) }) }) }
    const { controller, agent } = await bench({}, slow as never)
    const abort = new AbortController()
    const starting = controller.start(agent, { provider: 'fake', sources: { mic: true, others: false } }, abort.signal)
    abort.abort()
    await expect(starting).rejects.toMatchObject({ code: 'meeting/provider-failed', message: 'cancelled' })
    const { controller: disposed, agent: other, ctx } = await bench()
    await ctx.fiber.dispose()
    await expect(disposed.start(other, { provider: 'fake', sources: { mic: true, others: false } }, signal())).rejects.toThrow('disposed')
  })

  it('fails a follower whose queue overflows', async () => {
    const { controller, agent, provider } = await bench({ maxBufferedBytes: 1024 })
    const following = frames(controller, agent, 100)
    await settle()
    await controller.start(agent, { provider: 'fake', sources: { mic: true, others: false } }, signal())
    for (let i = 0; i < 40; i += 1) provider.streams[0]?.queue.push({ text: 'x'.repeat(200), startMs: 0, endMs: 1, final: false })
    await expect(following).rejects.toThrow('exceeded its buffer')
  })

  it('accepts uplink audio only for a recording source and answers unauthenticated upgrades', async () => {
    const { controller, agent, provider, webServer, connection } = await bench()
    const route = webServer.registerUpgrade.mock.calls[0]?.[0] as { handler: (req: unknown, socket: unknown, head: Buffer) => void }
    const server = createServer((_req, res) => { res.writeHead(404); res.end() })
    servers.push(server)
    server.on('upgrade', (req, socket, head) => { route.handler(req, socket, head) })
    await new Promise<void>((resolve) => { server.listen(0, '127.0.0.1', () => { resolve() }) })
    const base = `ws://127.0.0.1:${String((server.address() as AddressInfo).port)}/api/meeting.audio?sessionId=${agent.id}`
    const closed = (socket: WebSocket): Promise<number> => new Promise((resolve) => { socket.on('close', (code) => { resolve(code) }) })
    const opened = (socket: WebSocket): Promise<void> => new Promise((resolve, reject) => { socket.once('open', resolve); socket.once('error', reject) })

    expect(await closed(new WebSocket(`${base}&meetingId=none&source=mic`))).toBe(1008)
    const info = await controller.start(agent, { provider: 'fake', sources: { mic: true, others: false } }, signal())
    expect(await closed(new WebSocket(`${base}&meetingId=${info.id}&source=others`))).toBe(1008)
    expect(await closed(new WebSocket(`${base}&meetingId=other&source=mic`))).toBe(1008)
    const mic = new WebSocket(`${base}&meetingId=${info.id}&source=mic`)
    await opened(mic)
    mic.send(Buffer.alloc(640))
    await settle()
    expect(provider.streams[0]?.written).toEqual([640])
    const ending = closed(mic)
    await controller.stop(agent, info.id)
    expect(await ending).toBe(1000)
    expect(await closed(new WebSocket(`${base}&meetingId=${info.id}&source=mic`))).toBe(1008)

    connection.requestRejection.mockReturnValueOnce(401)
    await expect(opened(new WebSocket(`${base}&meetingId=${info.id}&source=mic`))).rejects.toThrow('401')
    connection.requestRejection.mockReturnValueOnce(403)
    await expect(opened(new WebSocket(`${base}&meetingId=${info.id}&source=mic`))).rejects.toThrow('403')
  })

  it('exposes a Remote error code for the provider lookup failure, including non-Error throws', async () => {
    const { controller, agent, ctx } = await bench()
    try {
      await controller.start(agent, { provider: 'nope', sources: { mic: true, others: false } }, signal())
    } catch (error) {
      expect(remoteErrorOf(error)?.code).toBe('meeting/provider-failed')
    }
    ctx.get('asr')!.get = () => { throw 'registry down' }
    await expect(controller.start(agent, { provider: 'fake', sources: { mic: true, others: false } }, signal()))
      .rejects.toMatchObject({ code: 'meeting/provider-failed', message: 'registry down' })
  })

  it('labels an unlabelled other voice S1, shares one stop across concurrent callers, and keeps finals that land while stopping', async () => {
    const { controller, agent, provider, events } = await bench()
    const info = await controller.start(agent, { provider: 'fake', sources: { mic: false, others: true } }, signal())
    const stream = provider.streams[0] as FakeStream
    stream.queue.push({ text: 'unlabelled', startMs: 0, endMs: 1, final: true })
    await settle()
    expect(events.at(-1)).toMatchObject({ type: 'meeting/segment', data: { speaker: 'S1' } })
    stream.end = () => { stream.queue.push({ text: 'flushed', speaker: 'Q', startMs: 2, endMs: 3, final: true }); stream.queue.finish(); return Promise.resolve() }
    const [first, second] = await Promise.all([controller.stop(agent, info.id), controller.stop(agent, info.id)])
    expect(first).toBe(second)
    expect(events.map(event => event.type === 'meeting/segment' ? event.data.speaker : event.type)).toEqual(['meeting/start', 'S1', 'S2', 'meeting/stop'])
    expect(first.segments).toBe(2)
    const failing = await bench()
    await failing.controller.start(failing.agent, { provider: 'fake', sources: { mic: true, others: false } }, signal())
    failing.provider.streams[0]?.queue.fail('plain failure' as unknown as Error)
    await settle()
    expect(failing.events.at(-1)).toMatchObject({ type: 'meeting/stop', data: { reason: 'error', error: 'plain failure' } })
  })
})

/** Open a real audio WebSocket for one source against a controller's registered uplink handler. */
async function openMicSocket(webServer: Bench['webServer'], agent: Agent, meetingId: MeetingId, source: 'mic' | 'others' = 'mic'): Promise<WebSocket> {
  const route = webServer.registerUpgrade.mock.calls[0]?.[0] as { handler: (req: unknown, socket: unknown, head: Buffer) => void }
  const server = createServer((_req, res) => { res.writeHead(404); res.end() })
  servers.push(server)
  server.on('upgrade', (req, socket, head) => { route.handler(req, socket, head) })
  await new Promise<void>((resolve) => { server.listen(0, '127.0.0.1', () => { resolve() }) })
  const base = `ws://127.0.0.1:${String((server.address() as AddressInfo).port)}/api/meeting.audio?sessionId=${agent.id}&meetingId=${meetingId}&source=${source}`
  const mic = new WebSocket(base)
  await new Promise<void>((resolve, reject) => { mic.once('open', resolve); mic.once('error', reject) })
  return mic
}

describe('mic-channel voiceprint verification', () => {
  it('reports not enrolled when the voiceprint seam is not mounted, and enrolling then fails loud', async () => {
    const { controller } = await bench()
    expect(await controller.voiceEnrolled()).toBe(false)
    await expect(controller.enrollVoice({ providerId: 'fake-vp', clip: Buffer.from([1, 2]).toString('base64') }))
      .rejects.toMatchObject({ code: 'meeting/voice-not-enrolled' })
  })

  it('refuses to start without headphones when no voiceprint seam is mounted at all', async () => {
    const { controller, agent, provider } = await bench()
    await expect(controller.start(agent, { provider: 'fake', sources: { mic: true, others: false }, headphonesDetected: false }, signal()))
      .rejects.toMatchObject({ code: 'meeting/voice-not-enrolled' })
    expect(provider.streams).toEqual([])
  })

  it('refuses an unregistered provider id and starting a meeting without headphones before anything is enrolled', async () => {
    const registry = fakeVoiceprintRegistry(() => true)
    const storageDomain = fakeStorageDomain()
    const { controller, agent, provider } = await bench({}, fakeProvider(), voiceOf(registry, storageDomain))
    await expect(controller.enrollVoice({ providerId: 'nope', clip: '' })).rejects.toMatchObject({ code: 'meeting/voice-not-enrolled' })
    expect(registry.provider.enroll).not.toHaveBeenCalled()
    await expect(controller.start(agent, { provider: 'fake', sources: { mic: true, others: false }, headphonesDetected: false }, signal()))
      .rejects.toMatchObject({ code: 'meeting/voice-not-enrolled' })
    expect(provider.streams).toEqual([])
  })

  it('refuses to start when the enrolled profile references a provider no longer registered', async () => {
    const registry = fakeVoiceprintRegistry(() => true)
    const storageDomain = fakeStorageDomain()
    storageDomain.profiles.set('self', { providerId: 'gone', embedding: [1, 0, 0], enrolledAt: new Date().toISOString() })
    const { controller, agent, provider } = await bench({}, fakeProvider(), voiceOf(registry, storageDomain))
    await expect(controller.start(agent, { provider: 'fake', sources: { mic: true, others: false }, headphonesDetected: false }, signal()))
      .rejects.toMatchObject({ code: 'meeting/voice-not-enrolled', message: expect.stringContaining('gone') as string })
    expect(provider.streams).toEqual([])
  })

  it('reports a non-Error registry lookup failure for the enrolled provider, including non-Error throws', async () => {
    const registry = fakeVoiceprintRegistry(() => true)
    // A vendor SDK may throw a bare string; the controller must still report it.
    registry.registry.get.mockImplementationOnce(() => { throw 'registry offline' })
    const storageDomain = fakeStorageDomain()
    storageDomain.profiles.set('self', { providerId: 'fake-vp', embedding: [1, 0, 0], enrolledAt: new Date().toISOString() })
    const { controller, agent, provider } = await bench({}, fakeProvider(), voiceOf(registry, storageDomain))
    await expect(controller.start(agent, { provider: 'fake', sources: { mic: true, others: false }, headphonesDetected: false }, signal()))
      .rejects.toMatchObject({ code: 'meeting/voice-not-enrolled', message: 'registry offline' })
    expect(provider.streams).toEqual([])
  })

  it('retries opening the voiceprint domain after a failed open instead of caching the failure', async () => {
    const registry = fakeVoiceprintRegistry(() => true)
    const storageDomain = fakeStorageDomain()
    storageDomain.open.mockRejectedValueOnce(new Error('backend unavailable'))
    const { controller } = await bench({}, fakeProvider(), voiceOf(registry, storageDomain))
    await expect(controller.voiceEnrolled()).resolves.toBe(false)
    await expect(controller.voiceEnrolled()).resolves.toBe(false)
    await controller.enrollVoice({ providerId: 'fake-vp', clip: Buffer.from([1]).toString('base64') })
    await expect(controller.voiceEnrolled()).resolves.toBe(true)
    // First call fails (not cached); the second call opens successfully and every later
    // call (including the enroll and the final check) reuses that one cached handle.
    expect(storageDomain.open).toHaveBeenCalledTimes(2)
  })

  it('enrolls a voice, persists it, and reports it enrolled', async () => {
    const registry = fakeVoiceprintRegistry(() => true)
    const storageDomain = fakeStorageDomain()
    const { controller } = await bench({}, fakeProvider(), voiceOf(registry, storageDomain))
    expect(await controller.voiceEnrolled()).toBe(false)
    await controller.enrollVoice({ providerId: 'fake-vp', clip: Buffer.from([1, 2, 3, 4]).toString('base64') })
    expect(registry.provider.enroll).toHaveBeenCalledWith({ pcm16: new Uint8Array([1, 2, 3, 4]), sampleRate: 16000 })
    expect(storageDomain.profiles.get('self')).toMatchObject({ providerId: 'fake-vp', embedding: [1, 0, 0] })
    expect(await controller.voiceEnrolled()).toBe(true)
  })

  it('labels mic segments by voiceprint match instead of trusting the channel when headphones are not detected', async () => {
    let matched = true
    const registry = fakeVoiceprintRegistry(() => matched)
    const storageDomain = fakeStorageDomain()
    const { controller, agent, provider, events, webServer } = await bench({}, fakeProvider(), voiceOf(registry, storageDomain))
    await controller.enrollVoice({ providerId: 'fake-vp', clip: Buffer.from([1, 2]).toString('base64') })
    const info = await controller.start(agent, { provider: 'fake', sources: { mic: true, others: false }, headphonesDetected: false }, signal())
    const mic = await openMicSocket(webServer, agent, info.id)
    mic.send(Buffer.alloc(3200)) // 100 ms of silence at 16 kHz mono PCM16
    await settle()

    provider.streams[0]?.queue.push({ text: 'yes', startMs: 0, endMs: 100, final: true })
    await settle()
    expect(events.at(-1)).toMatchObject({ type: 'meeting/segment', data: { source: 'mic', speaker: 'me' } })

    matched = false
    provider.streams[0]?.queue.push({ text: 'no', startMs: 0, endMs: 100, final: true })
    await settle()
    expect(events.at(-1)).toMatchObject({ type: 'meeting/segment', data: { source: 'mic', speaker: 'other' } })
    mic.close()
  })

  it('drops a verified mic segment whose match resolves after the Session has already closed', async () => {
    // A user-initiated stop() waits for pump() (which is itself waiting on the in-flight match)
    // before it ever reaches the 'stopped' phase, so it can never race this check. A Session
    // closing does: it aborts the meeting immediately, then drains pump() — exercising the
    // post-await re-check in `deliverVerifiedMic`.
    let release: (result: { isMatch: boolean; score: number }) => void = () => {}
    const registry = fakeVoiceprintRegistry(() => true)
    registry.provider.match.mockImplementationOnce(() => new Promise((resolve) => { release = resolve }))
    const storageDomain = fakeStorageDomain()
    const voice = voiceOf(registry, storageDomain)
    const { controller, agent, provider, events, webServer, disposeOwner } = await bench({}, fakeProvider(), voice)
    await controller.enrollVoice({ providerId: 'fake-vp', clip: Buffer.from([1, 2]).toString('base64') })
    const info = await controller.start(agent, { provider: 'fake', sources: { mic: true, others: false }, headphonesDetected: false }, signal())
    const mic = await openMicSocket(webServer, agent, info.id)
    mic.send(Buffer.alloc(3200))
    await settle()

    provider.streams[0]?.queue.push({ text: 'late', startMs: 0, endMs: 100, final: true })
    await settle()
    const closing = disposeOwner()
    await settle()
    release({ isMatch: true, score: 0.9 })
    await closing
    expect(events.filter(event => event.type === 'meeting/segment')).toEqual([])
    mic.close()
  })

  it('forwards "others" uplink audio to its stream without touching mic verification', async () => {
    const registry = fakeVoiceprintRegistry(() => true)
    const storageDomain = fakeStorageDomain()
    const { controller, agent, provider, webServer } = await bench({}, fakeProvider(), voiceOf(registry, storageDomain))
    const info = await controller.start(agent, { provider: 'fake', sources: { mic: false, others: true } }, signal())
    const route = webServer.registerUpgrade.mock.calls[0]?.[0] as { handler: (req: unknown, socket: unknown, head: Buffer) => void }
    const server = createServer((_req, res) => { res.writeHead(404); res.end() })
    servers.push(server)
    server.on('upgrade', (req, socket, head) => { route.handler(req, socket, head) })
    await new Promise<void>((resolve) => { server.listen(0, '127.0.0.1', () => { resolve() }) })
    const base = `ws://127.0.0.1:${String((server.address() as AddressInfo).port)}/api/meeting.audio?sessionId=${agent.id}&meetingId=${info.id}&source=others`
    const others = new WebSocket(base)
    await new Promise<void>((resolve, reject) => { others.once('open', resolve); others.once('error', reject) })
    others.send(Buffer.alloc(640))
    await settle()
    expect(provider.streams[0]?.written).toEqual([640])
    expect(registry.provider.match).not.toHaveBeenCalled()
    others.close()
  })

  it('trusts the mic channel outright, never touching the voiceprint seam, when headphonesDetected is true or omitted', async () => {
    const registry = fakeVoiceprintRegistry(() => false)
    const storageDomain = fakeStorageDomain()
    const { controller, agent, provider, events, webServer } = await bench({}, fakeProvider(), voiceOf(registry, storageDomain))
    const info = await controller.start(agent, { provider: 'fake', sources: { mic: true, others: false }, headphonesDetected: true }, signal())
    const mic = await openMicSocket(webServer, agent, info.id)
    mic.send(Buffer.alloc(3200))
    await settle()
    provider.streams[0]?.queue.push({ text: 'trusted', startMs: 0, endMs: 100, final: true })
    await settle()
    expect(events.at(-1)).toMatchObject({ type: 'meeting/segment', data: { source: 'mic', speaker: 'me' } })
    expect(registry.provider.match).not.toHaveBeenCalled()
    mic.close()
  })
})

/** The download route the controller registered on the connection. */
function recordingRoute(connection: Bench['connection']): (request: Request) => Promise<Response> {
  return (connection.fetch.register.mock.calls[0]?.[0] as { fetch: (request: Request) => Promise<Response> }).fetch
}

describe('meeting recordings', () => {
  it('creates meeting directories under the meetings root', async () => {
    const root = await meetingsRoot()
    const { controller } = await bench({ meetingsRoot: root })
    const first = await controller.createMeetingDirectory()
    const second = await controller.createMeetingDirectory()
    expect(first.startsWith(root)).toBe(true)
    expect(second.startsWith(root)).toBe(true)
    expect(second).not.toBe(first)
  })

  it('mixes both channels into one WAV on stop, lists it, and serves it for download', async () => {
    const root = await meetingsRoot()
    const { controller, agent, provider, webServer, connection } = await bench({ meetingsRoot: root, recordAudio: true })
    expect(connection.fetch.register).toHaveBeenCalledWith(expect.objectContaining({ path: MEETING_RECORDING_PATH, methods: ['GET', 'HEAD'] }))
    const info = await controller.start(agent, { provider: 'fake', sources: { mic: true, others: true } }, signal())
    const mic = await openMicSocket(webServer, agent, info.id, 'mic')
    const others = await openMicSocket(webServer, agent, info.id, 'others')
    mic.send(Buffer.alloc(3200, 1))
    others.send(Buffer.alloc(3200, 1))
    await vi.waitFor(() => { expect(provider.streams.map(stream => stream.written.length)).toEqual([1, 1]) })
    await controller.stop(agent, info.id)
    const recordings = await controller.recordings(agent)
    expect(recordings).toEqual([{
      meetingId: info.id, startedAt: info.startedAt, bytes: expect.any(Number) as number, durationMs: expect.any(Number) as number,
    }])
    const [recording] = recordings
    expect(recording?.bytes).toBeGreaterThanOrEqual(44 + 3200)
    expect(recording?.durationMs).toBe(((recording?.bytes ?? 0) - 44) / 32)

    const fetch = recordingRoute(connection)
    const url = `http://dsh.local${MEETING_RECORDING_PATH}?sessionId=${agent.id}&meetingId=${info.id}`
    const download = await fetch(new Request(url))
    expect(download.status).toBe(200)
    expect(download.headers.get('content-type')).toBe('audio/wav')
    expect(download.headers.get('content-disposition')).toMatch(/^attachment; filename="meeting-\d{4}-\d{2}-\d{2}-\d{6}\.wav"$/u)
    const bytes = Buffer.from(await download.arrayBuffer())
    expect(bytes.length).toBe(recording?.bytes)
    expect(bytes.toString('ascii', 0, 4)).toBe('RIFF')
    const head = await fetch(new Request(url, { method: 'HEAD' }))
    expect([head.status, head.headers.get('content-length'), await head.text()]).toEqual([200, String(recording?.bytes), ''])
    expect((await fetch(new Request(`http://dsh.local${MEETING_RECORDING_PATH}`))).status).toBe(400)
    expect((await fetch(new Request(`http://dsh.local${MEETING_RECORDING_PATH}?sessionId=..&meetingId=${info.id}`))).status).toBe(400)
    expect((await fetch(new Request(`http://dsh.local${MEETING_RECORDING_PATH}?sessionId=${agent.id}&meetingId=missing`))).status).toBe(404)
    mic.close()
    others.close()
  })

  it('lists only recordings the Session log knows about', async () => {
    const root = await meetingsRoot()
    const { controller, agent, ctx } = await bench({ meetingsRoot: root })
    const dir = await new RecordingStore(root).prepare(agent.id, undefined)
    await writeFile(join(dir, '2026-01-01-000000-ghost.wav'), Buffer.alloc(44))
    expect(await controller.recordings(agent)).toEqual([])
    vi.spyOn(ctx.sessionProjections, 'stateOf').mockReturnValueOnce(undefined)
    expect(await controller.recordings(agent)).toEqual([])
  })

  it('logs a stop error when the recording cannot be saved', async () => {
    const root = await meetingsRoot()
    const { controller, agent, provider, webServer, events } = await bench({ meetingsRoot: root, recordAudio: true })
    const info = await controller.start(agent, { provider: 'fake', sources: { mic: true, others: false } }, signal())
    const mic = await openMicSocket(webServer, agent, info.id)
    mic.send(Buffer.alloc(3200, 1))
    await vi.waitFor(() => { expect(provider.streams[0]?.written.length).toBe(1) })
    await rm(join(root, 'other'), { recursive: true })
    await controller.stop(agent, info.id)
    expect(events.at(-1)).toMatchObject({ type: 'meeting/stop', data: { reason: 'user', error: expect.stringMatching(/^Recording could not be saved \(Error: ENOENT/u) as string } })
    mic.close()
  })

  it('keeps the provider error when a failed meeting also cannot save its recording', async () => {
    const root = await meetingsRoot()
    const { controller, agent, provider, webServer, events } = await bench({ meetingsRoot: root, recordAudio: true })
    const info = await controller.start(agent, { provider: 'fake', sources: { mic: true, others: false } }, signal())
    const mic = await openMicSocket(webServer, agent, info.id)
    mic.send(Buffer.alloc(3200, 1))
    await vi.waitFor(() => { expect(provider.streams[0]?.written.length).toBe(1) })
    await rm(join(root, 'other'), { recursive: true })
    provider.streams[0]?.queue.fail(new Error('vendor dropped'))
    await vi.waitFor(() => { expect(events.at(-1)).toMatchObject({ type: 'meeting/stop', data: { reason: 'error', error: 'vendor dropped' } }) })
    mic.close()
  })

  it('saves no audio when recording is off', async () => {
    const root = await meetingsRoot()
    const { controller, agent } = await bench({ meetingsRoot: root })
    const info = await controller.start(agent, { provider: 'fake', sources: { mic: true, others: false } }, signal())
    await controller.stop(agent, info.id)
    expect(await readdir(root)).toEqual([])
  })

  it('mixes the audio a crashed Host left behind before closing that recording, and keeps parts it cannot mix', async () => {
    const root = await meetingsRoot()
    const { controller, agent, events } = await bench({ meetingsRoot: root, recordAudio: true })
    const dir = await new RecordingStore(root).prepare(agent.id, undefined)
    agent.session.append('meeting/start', { meetingId: 'crashed' as MeetingId, provider: 'fake', providerLabel: 'Fake', sources: { mic: true, others: false } })
    await writeFile(join(dir, '.crashed.mic.0.pcm'), Buffer.alloc(64, 1))
    const info = await controller.start(agent, { provider: 'fake', sources: { mic: true, others: false } }, signal())
    expect(events.find(event => event.type === 'meeting/stop')).toMatchObject({ data: { meetingId: 'crashed', reason: 'session-closed' } })
    expect((await controller.recordings(agent)).map(recording => recording.meetingId)).toEqual(['crashed'])
    await controller.stop(agent, info.id)

    agent.session.append('meeting/start', { meetingId: 'broken' as MeetingId, provider: 'fake', providerLabel: 'Fake', sources: { mic: true, others: false } })
    await mkdir(join(dir, '.broken.mic.0.pcm'))
    const next = await controller.start(agent, { provider: 'fake', sources: { mic: true, others: false } }, signal())
    expect(events.filter(event => event.type === 'meeting/stop').at(-1)).toMatchObject({ data: { meetingId: 'broken', reason: 'session-closed' } })
    expect(await readdir(dir)).toContain('.broken.mic.0.pcm')
    await controller.stop(agent, next.id)
  })
})
