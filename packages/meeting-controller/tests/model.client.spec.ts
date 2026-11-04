/** Browser meeting view: follow frames, start/stop, uplink lifecycle, and failure reporting. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RemoteStream, RemoteStreamCarrierError, type ClientRemote } from '@deepseek-ai/dsh-api-gateway/client'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { RemoteError, type RemoteResult } from '@deepseek-ai/dsh-typert-protocol'
import type {} from '@deepseek-ai/dsh-api-meeting-controller/remote'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { MeetingView, type MeetingRemote } from '../src/client/model.ts'
import { AudioUplinkSocket, audioUplinkUrl } from '../src/client/uplink.ts'
import type { MeetingFrame, MeetingId, MeetingInfo } from '../src/types.ts'

const sessionId = 'session' as SessionId
const info: MeetingInfo = {
  id: 'm1' as MeetingId, provider: 'fake', providerLabel: 'Fake', sources: { mic: true, others: true }, phase: 'recording', startedAt: 1, segments: 0,
}
const success = <T>(value: T): RemoteResult<T> => ({ ok: true, value })
const cleanups: (() => void | Promise<void>)[] = []
afterEach(async () => { for (const close of cleanups.splice(0).reverse()) await close() })

function untilAborted(signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) resolve()
    else signal?.addEventListener('abort', () => { resolve() }, { once: true })
  })
}

/** A page WebSocket the test opens and closes by hand. */
class FakeSocket extends EventTarget {
  static readonly all: FakeSocket[] = []
  binaryType = 'blob'
  bufferedAmount = 0
  readonly sent: number[] = []
  readonly closes: [number, string][] = []
  constructor(readonly url: string) { super(); FakeSocket.all.push(this) }
  open(): void { this.dispatchEvent(new Event('open')) }
  drop(code = 1006, reason = ''): void { this.dispatchEvent(Object.assign(new Event('close'), { code, reason })) }
  send(data: ArrayBuffer): void { this.sent.push(data.byteLength) }
  close(code: number, reason: string): void { this.closes.push([code, reason]) }
}

function fixture(frames: (signal?: AbortSignal) => AsyncIterable<MeetingFrame> = async function* (signal) {
  yield { type: 'snapshot', sequence: 1, info: null, partials: [] }
  await untilAborted(signal)
}) {
  FakeSocket.all.length = 0
  const remote: MeetingRemote = {
    environment: vi.fn<MeetingRemote['environment']>(async () => success({ providers: [{ id: 'fake', label: 'Fake', credentialRef: 'FAKE_KEY' }], defaultProvider: 'fake' })),
    start: vi.fn<MeetingRemote['start']>(async () => success(info)),
    stop: vi.fn<MeetingRemote['stop']>(async () => success({ ...info, phase: 'stopped', stopReason: 'user', segments: 3 })),
    follow: vi.fn<MeetingRemote['follow']>((_sessionId, signal) => frames(signal)),
    enrollVoice: vi.fn<MeetingRemote['enrollVoice']>(async () => success(undefined)),
    voiceEnrolled: vi.fn<MeetingRemote['voiceEnrolled']>(async () => success(true)),
    recordings: vi.fn<MeetingRemote['recordings']>(async () => success([{ meetingId: info.id, startedAt: 1, durationMs: 1000, bytes: 32_044 }])),
  }
  const generation = createSnapshotStore<ReturnType<ConstructorParameters<typeof RemoteStream>[0]['generation']['getSnapshot']>>(undefined)
  const streams: RemoteStream<unknown>[] = []
  const gateway: Pick<ClientRemote, '$stream'> = {
    $stream: (option) => { const stream = new RemoteStream({ generation }, option); streams.push(stream); return stream },
  }
  cleanups.push(async () => { await Promise.all(streams.map(stream => stream.dispose())) })
  const model = new MeetingView(sessionId, remote, gateway, {
    origin: 'https://dsh.local', maxUplinkBufferedBytes: 100, uplinkRetryMs: 5, connect: url => new FakeSocket(url) as unknown as WebSocket,
  })
  cleanups.push(() => model.dispose())
  return { model, remote, generation }
}

describe('audioUplinkUrl', () => {
  it('addresses the meeting audio path on the page origin', () => {
    expect(audioUplinkUrl('https://dsh.local', { sessionId: 's', meetingId: 'm' as MeetingId, source: 'mic' }))
      .toBe('wss://dsh.local/api/meeting.audio?sessionId=s&meetingId=m&source=mic')
    expect(audioUplinkUrl('http://127.0.0.1:3000', { sessionId: 's', meetingId: 'm' as MeetingId, source: 'others' }))
      .toBe('ws://127.0.0.1:3000/api/meeting.audio?sessionId=s&meetingId=m&source=others')
  })
})

describe('AudioUplinkSocket', () => {
  it('drops frames before open and under backpressure, and reports phases once', () => {
    const phases: string[] = []
    const socket = new AudioUplinkSocket('ws://x', {
      sessionId: 's', meetingId: 'm' as MeetingId, source: 'mic', maxBufferedBytes: 10, onPhase: (phase, reason) => { phases.push(`${phase}:${reason ?? ''}`) },
    }, url => new FakeSocket(url) as unknown as WebSocket)
    const fake = FakeSocket.all.at(-1) as FakeSocket
    socket.send(new ArrayBuffer(4))
    expect(socket.dropped).toBe(1)
    fake.open()
    socket.send(new ArrayBuffer(4))
    fake.bufferedAmount = 11
    socket.send(new ArrayBuffer(4))
    expect(fake.sent).toEqual([4])
    expect(socket.dropped).toBe(2)
    const reasoned = new AudioUplinkSocket('ws://z', { sessionId: 's', meetingId: 'm' as MeetingId, source: 'mic', maxBufferedBytes: 10, onPhase: (phase, reason) => { phases.push(`${phase}:${reason ?? ''}`) } }, url => new FakeSocket(url) as unknown as WebSocket)
    ;(FakeSocket.all.at(-1) as FakeSocket).drop(4000, 'bye')
    expect(phases.at(-1)).toBe('closed:bye')
    reasoned.close()
    socket.close()
    socket.close()
    fake.drop(1000, 'late')
    expect(fake.closes).toEqual([[1000, 'capture stopped']])
    expect(phases).toEqual(['open:', 'closed:bye', 'closed:capture stopped'])
    const dropped = new AudioUplinkSocket('ws://y', { sessionId: 's', meetingId: 'm' as MeetingId, source: 'mic', maxBufferedBytes: 10, onPhase: (phase, reason) => { phases.push(`${phase}:${reason ?? ''}`) } }, url => new FakeSocket(url) as unknown as WebSocket)
    ;(FakeSocket.all.at(-1) as FakeSocket).drop(1008)
    expect(phases.at(-1)).toBe('closed:1008')
    expect(dropped.dropped).toBe(0)
  })

  it('connects with the page WebSocket by default and reports the refused connection', async () => {
    const phases: string[] = []
    new AudioUplinkSocket('ws://127.0.0.1:1/api/meeting.audio', {
      sessionId: 's', meetingId: 'm' as MeetingId, source: 'mic', maxBufferedBytes: 10, onPhase: (phase) => { phases.push(phase) },
    })
    await expect.poll(() => phases).toEqual(['closed'])
  })
})

describe('MeetingView', () => {
  it('does not open audio uplinks when disposed before the start reply', async () => {
    const reply = Promise.withResolvers<RemoteResult<MeetingInfo>>()
    const { model, remote } = fixture()
    vi.mocked(remote.start).mockReturnValueOnce(reply.promise)
    const starting = model.start({ provider: 'fake', sources: { mic: true, others: true } })
    await model.dispose()
    reply.resolve(success(info))
    await starting
    expect(FakeSocket.all).toHaveLength(0)
    expect(model.state.getSnapshot().phase).not.toBe('recording')
  })

  it('settles a stop from the Host feed before the unary reply and ignores delayed stopping frames', async () => {
    const terminal = Promise.withResolvers<undefined>()
    const late = Promise.withResolvers<undefined>()
    const consumed = Promise.withResolvers<undefined>()
    const reply = Promise.withResolvers<RemoteResult<MeetingInfo>>()
    const stopped: MeetingInfo = { ...info, phase: 'stopped', stopReason: 'user' }
    const { model, remote } = fixture(async function* (signal) {
      yield { type: 'snapshot', sequence: 1, info, partials: [] }
      await terminal.promise
      yield { type: 'state', sequence: 2, info: stopped }
      await late.promise
      yield { type: 'state', sequence: 3, info: { ...info, phase: 'stopping' } }
      consumed.resolve(undefined)
      await untilAborted(signal)
    })
    model.mount()
    await expect.poll(() => model.state.getSnapshot().phase).toBe('recording')
    vi.mocked(remote.stop).mockReturnValueOnce(reply.promise)
    const stopping = model.stop()
    terminal.resolve(undefined)
    await expect.poll(() => model.state.getSnapshot().phase).toBe('stopped')
    late.resolve(undefined)
    await consumed.promise
    reply.resolve(success(stopped))
    await stopping
    expect(model.state.getSnapshot().phase).toBe('stopped')
  })

  it('ignores the previous meeting feed while a new start is pending', async () => {
    const previous = Promise.withResolvers<undefined>()
    const consumed = Promise.withResolvers<undefined>()
    const reply = Promise.withResolvers<RemoteResult<MeetingInfo>>()
    const { model, remote } = fixture(async function* (signal) {
      yield { type: 'snapshot', sequence: 1, info, partials: [] }
      await previous.promise
      yield { type: 'state', sequence: 2, info: { ...info, phase: 'stopped', error: 'previous failure' } }
      consumed.resolve(undefined)
      await untilAborted(signal)
    })
    model.mount()
    await expect.poll(() => model.state.getSnapshot().phase).toBe('recording')
    await model.stop()
    vi.mocked(remote.start).mockReturnValueOnce(reply.promise)
    const starting = model.start({ provider: 'fake', sources: { mic: true, others: false } })
    previous.resolve(undefined)
    await consumed.promise
    expect(model.state.getSnapshot().phase).toBe('starting')
    reply.resolve(success({ ...info, id: 'm2' as MeetingId }))
    await starting
    expect(model.state.getSnapshot().phase).toBe('recording')
  })

  it('loads the environment, follows the snapshot, starts a meeting with uplinks, and stops it', async () => {
    const { model, remote } = fixture()
    await model.loadEnvironment()
    expect(model.state.getSnapshot().environment).toEqual({ providers: [{ id: 'fake', label: 'Fake', credentialRef: 'FAKE_KEY' }], defaultProvider: 'fake' })
    const detach = model.mount()
    const second = model.mount()
    await expect.poll(() => model.state.getSnapshot().connected).toBe(true)
    expect(remote.follow).toHaveBeenCalledOnce()
    second()
    expect(model.state.getSnapshot().connected).toBe(true)
    expect(model.state.getSnapshot()).toMatchObject({ phase: 'idle', info: undefined })
    await model.start({ provider: 'fake', sources: { mic: true, others: true } })
    expect(remote.start).toHaveBeenCalledWith(sessionId, { provider: 'fake', sources: { mic: true, others: true } }, expect.any(AbortSignal))
    expect(model.state.getSnapshot()).toMatchObject({ phase: 'recording', info, uplinks: { mic: 'connecting', others: 'connecting' } })
    expect(FakeSocket.all.map(socket => socket.url)).toEqual([
      'wss://dsh.local/api/meeting.audio?sessionId=session&meetingId=m1&source=mic',
      'wss://dsh.local/api/meeting.audio?sessionId=session&meetingId=m1&source=others',
    ])
    const [mic, others] = FakeSocket.all as [FakeSocket, FakeSocket]
    mic.open()
    others.open()
    expect(model.state.getSnapshot().uplinks).toEqual({ mic: 'open', others: 'open' })
    model.send('mic', new ArrayBuffer(8))
    model.send('others', new ArrayBuffer(4))
    expect(mic.sent).toEqual([8])
    expect(others.sent).toEqual([4])
    await model.start({ provider: 'fake', sources: { mic: true, others: false } })
    expect(remote.start).toHaveBeenCalledOnce()
    await model.stop()
    expect(remote.stop).toHaveBeenCalledWith(sessionId, 'm1')
    expect(model.state.getSnapshot()).toMatchObject({ phase: 'stopped', uplinks: {}, info: { segments: 3 } })
    expect(mic.closes).toEqual([[1000, 'capture stopped']])
    await model.stop()
    expect(remote.stop).toHaveBeenCalledOnce()
    detach()
    detach()
    expect(model.state.getSnapshot().connected).toBe(false)
  })

  it('reopens an uplink the Host dropped while recording and stops retrying once stopped', async () => {
    const { model } = fixture()
    await model.start({ provider: 'fake', sources: { mic: true, others: false } })
    const first = FakeSocket.all[0] as FakeSocket
    first.open()
    first.drop(1006)
    expect(model.state.getSnapshot().uplinks).toEqual({ mic: 'closed' })
    await expect.poll(() => FakeSocket.all.length).toBe(2)
    expect(model.state.getSnapshot().uplinks).toEqual({ mic: 'connecting' })
    first.drop(1006)
    ;(FakeSocket.all[1] as FakeSocket).drop(1006)
    await model.stop()
    await new Promise(resolve => setTimeout(resolve, 15))
    expect(FakeSocket.all.length).toBe(2)
  })

  it('mirrors partial and state frames, clears partials on finals, and closes uplinks when the Host stops the meeting', async () => {
    const { model } = fixture(async function* (signal) {
      yield { type: 'snapshot', sequence: 1, info, partials: [{ source: 'mic', speaker: 'me', text: 'hel' }] }
      yield { type: 'partial', sequence: 2, partial: { source: 'others', speaker: 'S1', text: 'hi' } }
      yield { type: 'partial', sequence: 3, partial: { source: 'mic', speaker: 'me', text: '' } }
      yield { type: 'state', sequence: 4, info: { ...info, segments: 1 } }
      yield { type: 'state', sequence: 5, info: { ...info, segments: 1, phase: 'stopped', stopReason: 'error', error: 'vendor closed' } }
      await untilAborted(signal)
    })
    const history: string[] = []
    model.state.subscribe(() => {
      const state = model.state.getSnapshot()
      history.push(`${state.phase}:${String(state.info?.segments ?? '-')}:${state.partials.map(partial => `${partial.source}=${partial.text}`).join(',')}`)
    })
    model.mount()
    await expect.poll(() => model.state.getSnapshot().phase).toBe('failed')
    expect(history).toContain('recording:0:mic=hel')
    expect(history).toContain('recording:0:mic=hel,others=hi')
    expect(history).toContain('recording:0:others=hi')
    expect(history).toContain('recording:1:others=hi')
    expect(model.state.getSnapshot()).toMatchObject({ error: 'vendor closed', partials: [], uplinks: {}, info: { segments: 1 } })
  })

  it('keeps a transitional phase while its Remote call is in flight and adopts a null snapshot afterwards', async () => {
    const started = Promise.withResolvers<RemoteResult<MeetingInfo>>()
    const { model, remote } = fixture(async function* (signal) {
      yield { type: 'snapshot', sequence: 1, info: null, partials: [] }
      await untilAborted(signal)
    })
    vi.mocked(remote.start).mockReturnValueOnce(started.promise)
    const starting = model.start({ provider: 'fake', sources: { mic: true, others: false } })
    model.mount()
    await expect.poll(() => model.state.getSnapshot().connected).toBe(true)
    expect(model.state.getSnapshot().phase).toBe('starting')
    started.resolve(success(info))
    await starting
    expect(model.state.getSnapshot().phase).toBe('recording')
  })

  it('reports Remote refusals with their issue and invalid frame sequences', async () => {
    const { model, remote } = fixture()
    vi.mocked(remote.start).mockResolvedValueOnce({ ok: false, error: new RemoteError('meeting/active', 'busy', { meetingId: 'm0' as MeetingId }) })
    await model.start({ provider: 'fake', sources: { mic: true, others: false } })
    expect(model.state.getSnapshot()).toMatchObject({ phase: 'failed', issue: 'alreadyActive', error: 'busy' })
    vi.mocked(remote.start).mockResolvedValueOnce({ ok: false, error: new RemoteError('meeting/provider-failed', 'no key', { provider: 'fake', source: 'mic' }) })
    await model.start({ provider: 'fake', sources: { mic: true, others: false } })
    expect(model.state.getSnapshot()).toMatchObject({ phase: 'failed', issue: 'providerFailed' })
    vi.mocked(remote.environment).mockResolvedValueOnce({ ok: false, error: new RemoteError('meeting/unavailable', 'gone', {}) })
    await model.loadEnvironment()
    expect(model.state.getSnapshot()).toMatchObject({ issue: 'unavailable' })
    vi.mocked(remote.start).mockRejectedValueOnce(new Error('offline'))
    await model.start({ provider: 'fake', sources: { mic: true, others: false } })
    expect(model.state.getSnapshot()).toMatchObject({ phase: 'failed', issue: undefined, error: 'offline' })
    vi.mocked(remote.start).mockRejectedValueOnce('bad')
    await model.start({ provider: 'fake', sources: { mic: true, others: false } })
    expect(model.state.getSnapshot()).toMatchObject({ error: 'bad' })
    await model.start({ provider: 'fake', sources: { mic: true, others: false } })
    vi.mocked(remote.stop).mockResolvedValueOnce({ ok: false, error: new RemoteError('meeting/unavailable', 'gone', {}) })
    await model.stop()
    expect(model.state.getSnapshot()).toMatchObject({ phase: 'failed', issue: 'unavailable', error: 'gone' })

    const backwards = fixture(async function* (signal) {
      yield { type: 'snapshot', sequence: 5, info: null, partials: [] }
      yield { type: 'state', sequence: 4, info }
      await untilAborted(signal)
    })
    backwards.model.mount()
    await expect.poll(() => backwards.model.state.getSnapshot().issue).toBe('invalidFrame')

    const missing = fixture(async function* (signal) {
      yield { type: 'state', sequence: 1, info }
      await untilAborted(signal)
    })
    missing.model.mount()
    await expect.poll(() => missing.model.state.getSnapshot().issue).toBe('invalidFrame')

    const doubled = fixture(async function* (signal) {
      yield { type: 'snapshot', sequence: 1, info: null, partials: [] }
      yield { type: 'snapshot', sequence: 2, info: null, partials: [] }
      await untilAborted(signal)
    })
    doubled.model.mount()
    await expect.poll(() => doubled.model.state.getSnapshot().issue).toBe('invalidFrame')

    const ended = fixture(async function* () {
      yield { type: 'snapshot', sequence: 1, info: null, partials: [] }
    })
    ended.model.mount()
    await expect.poll(() => ended.model.state.getSnapshot().issue).toBe('followEnded')
  })

  it('adopts a null snapshot after a meeting stopped and ignores stale uplink sockets', async () => {
    let snapshots = 0
    const { model } = fixture(async function* (signal) {
      snapshots += 1
      yield { type: 'snapshot', sequence: 1, info: snapshots === 1 ? { ...info, phase: 'stopped', stopReason: 'user' } : null, partials: [] }
      await untilAborted(signal)
    })
    model.mount()
    await expect.poll(() => model.state.getSnapshot().phase).toBe('stopped')
    await model.start({ provider: 'fake', sources: { mic: true, others: false } })
    const stale = FakeSocket.all[0] as FakeSocket
    ;(model as unknown as { openUplink(source: 'mic'): void }).openUplink('mic')
    expect(stale.closes).toEqual([[1000, 'capture stopped']])
    stale.open()
    expect(model.state.getSnapshot().uplinks).toEqual({ mic: 'connecting' })
    await model.stop()
    ;(model as unknown as { adopt(info: null, partials: []): void }).adopt(null, [])
    expect(model.state.getSnapshot()).toMatchObject({ phase: 'stopped', info: undefined })
    await model.dispose()
    ;(model as unknown as { openUplink(source: 'mic'): void }).openUplink('mic')
    expect(FakeSocket.all.length).toBe(2)
  })

  it('keeps the stopping phase while stop is in flight and drops frames from a replaced stream', async () => {
    const stopped = Promise.withResolvers<RemoteResult<MeetingInfo>>()
    const releases: (() => void)[] = []
    const { model, remote } = fixture(async function* (signal) {
      yield { type: 'snapshot', sequence: 1, info, partials: [] }
      await Promise.race([new Promise<void>((resolve) => { releases.push(resolve) }), untilAborted(signal)])
      if (signal?.aborted) return
      yield { type: 'state', sequence: 2, info: { ...info, segments: 9 } }
      await untilAborted(signal)
    })
    vi.mocked(remote.stop).mockReturnValueOnce(stopped.promise)
    model.mount()
    await expect.poll(() => model.state.getSnapshot().phase).toBe('recording')
    const stopping = model.stop()
    expect(model.state.getSnapshot().phase).toBe('stopping')
    model.reconnect()
    releases[0]?.()
    await new Promise(resolve => setTimeout(resolve, 10))
    expect(model.state.getSnapshot().info?.segments).toBe(0)
    await expect.poll(() => model.state.getSnapshot().phase).toBe('stopping')
    stopped.resolve(success({ ...info, phase: 'stopped', stopReason: 'user', segments: 2 }))
    await stopping
    expect(model.state.getSnapshot()).toMatchObject({ phase: 'stopped', info: { segments: 2 } })
    void model.dispose()
    model.reconnect()
  })

  it('ignores frames, failures, and carrier reports from a stream it already replaced', async () => {
    const options: { carrierFailed?: (error: Error) => void }[] = []
    const remote: MeetingRemote = {
      environment: vi.fn<MeetingRemote['environment']>(async () => success({ providers: [], defaultProvider: 'fake' })),
      start: vi.fn<MeetingRemote['start']>(async () => success(info)),
      stop: vi.fn<MeetingRemote['stop']>(async () => success(info)),
      follow: vi.fn<MeetingRemote['follow']>(),
      enrollVoice: vi.fn<MeetingRemote['enrollVoice']>(),
      voiceEnrolled: vi.fn<MeetingRemote['voiceEnrolled']>(),
      recordings: vi.fn<MeetingRemote['recordings']>(),
    }
    /** A hand-driven stream standing in for the Gateway supervisor. */
    class ManualStream {
      private readonly items: unknown[] = []
      private wake: (() => void) | undefined
      private done = false
      push(item: unknown): void { this.items.push(item); this.wake?.() }
      /** Disposal completes only when the test releases it, so late items still reach the consumer. */
      release(): void { this.done = true; this.wake?.() }
      dispose(): Promise<void> {
        return new Promise((resolve) => {
          const wait = (): void => { if (this.done) resolve(); else setTimeout(wait, 1) }
          wait()
        })
      }
      async *[Symbol.asyncIterator](): AsyncIterator<unknown> {
        for (;;) {
          const next = this.items.shift()
          if (next !== undefined) { if (next instanceof Error) throw next; yield next; continue }
          if (this.done) return
          await new Promise<void>((resolve) => { this.wake = resolve })
        }
      }
    }
    const streams: ManualStream[] = []
    const gateway = {
      $stream: (option: { carrierFailed?: (error: Error) => void }) => {
        options.push(option)
        const stream = new ManualStream()
        streams.push(stream)
        return stream
      },
    }
    const model = new MeetingView(sessionId, remote, gateway as unknown as Pick<ClientRemote, '$stream'>, {
      origin: 'https://dsh.local', maxUplinkBufferedBytes: 10, uplinkRetryMs: 5,
    })
    cleanups.push(() => model.dispose())
    model.mount()
    const item = (value: MeetingFrame, generation = 1) => ({ generation, value, signal: new AbortController().signal, accept: () => {} })
    streams[0]?.push(item({ type: 'snapshot', sequence: 1, info: null, partials: [] }))
    await expect.poll(() => model.state.getSnapshot().connected).toBe(true)
    model.reconnect()
    streams[1]?.push(item({ type: 'snapshot', sequence: 1, info: null, partials: [] }))
    await expect.poll(() => model.state.getSnapshot().connected).toBe(true)
    model.reconnect()
    streams[2]?.push(item({ type: 'snapshot', sequence: 1, info, partials: [] }))
    await expect.poll(() => model.state.getSnapshot().phase).toBe('recording')
    streams[0]?.push(new Error('old stream failed'))
    streams[1]?.push(item({ type: 'state', sequence: 2, info: { ...info, segments: 7 } }))
    options[0]?.carrierFailed?.(new Error('old carrier'))
    await new Promise(resolve => setTimeout(resolve, 10))
    expect(model.state.getSnapshot()).toMatchObject({ phase: 'recording', connected: true, info: { segments: 0 } })
    options[2]?.carrierFailed?.(new Error('current carrier'))
    expect(model.state.getSnapshot().connected).toBe(false)
    for (const stream of streams) stream.release()
  })

  it('abandons a start whose answer arrives after disposal', async () => {
    const started = Promise.withResolvers<RemoteResult<MeetingInfo>>()
    const { model, remote } = fixture()
    vi.mocked(remote.start).mockReturnValueOnce(started.promise)
    const starting = model.start({ provider: 'fake', sources: { mic: true, others: false } })
    await model.dispose()
    started.resolve(success(info))
    await starting
    expect(model.state.getSnapshot().phase).toBe('starting')
    expect(FakeSocket.all).toEqual([])
  })

  it('reports a lost carrier as disconnected rather than failed', async () => {
    const { model } = fixture(async function* () {
      yield { type: 'snapshot', sequence: 1, info: null, partials: [] }
      throw new RemoteStreamCarrierError('carrier lost')
    })
    const connected: boolean[] = []
    model.state.subscribe(() => { connected.push(model.state.getSnapshot().connected) })
    model.mount()
    await expect.poll(() => connected.includes(true) && connected.at(-1) === false).toBe(true)
    expect(model.state.getSnapshot().phase).toBe('idle')
  })

  it('enrolls a voice and reports enrollment status without touching recording state', async () => {
    const { model, remote } = fixture()
    await model.enrollVoice('camplusplus', 'cGNtMTY=')
    expect(remote.enrollVoice).toHaveBeenCalledWith({ providerId: 'camplusplus', clip: 'cGNtMTY=' })
    expect(model.state.getSnapshot().phase).toBe('idle')
    await expect(model.voiceEnrolled()).resolves.toBe(true)
  })

  it('lists this Session\'s recordings without touching recording state', async () => {
    const { model, remote } = fixture()
    await expect(model.recordings()).resolves.toEqual([{ meetingId: info.id, startedAt: 1, durationMs: 1000, bytes: 32_044 }])
    expect(remote.recordings).toHaveBeenCalledWith(sessionId)
    expect(model.recordingUrl(info.id)).toBe('https://dsh.local/api/meeting.recording?sessionId=session&meetingId=m1')
    expect(model.state.getSnapshot().phase).toBe('idle')
  })

  it('rejects enrollVoice/voiceEnrolled when the Host refuses', async () => {
    const { model, remote } = fixture()
    vi.mocked(remote.enrollVoice).mockResolvedValueOnce({ ok: false, error: new RemoteError('meeting/voice-not-enrolled', 'no voiceprint seam', {}) })
    await expect(model.enrollVoice('camplusplus', 'cGNtMTY=')).rejects.toThrow('no voiceprint seam')
    vi.mocked(remote.voiceEnrolled).mockResolvedValueOnce({ ok: false, error: new RemoteError('meeting/voice-not-enrolled', 'no voiceprint seam', {}) })
    await expect(model.voiceEnrolled()).rejects.toThrow('no voiceprint seam')
  })
})
