import { afterEach, describe, expect, it } from 'vitest'
import { WebSocketServer, type WebSocket as ServerSocket } from 'ws'
import { AsrSegmentQueue, AsrTransportError, openAsrWebSocket, segmentsBySpeaker, type AsrSegment, type AsrWireProtocol } from '@deepseek-ai/dsh-asr'

interface FakeVendor {
  url: string
  readonly sockets: ServerSocket[]
  readonly received: { text: string[]; binary: number[]; headers: Record<string, string | string[] | undefined> }
  close(): Promise<void>
}

const servers: WebSocketServer[] = []

/** A vendor that records what it hears and lets the test script its answers. */
function fakeVendor(onConnection?: (socket: ServerSocket) => void): Promise<FakeVendor> {
  const wss = new WebSocketServer({ port: 0, host: '127.0.0.1' })
  servers.push(wss)
  const vendor: FakeVendor = {
    url: '',
    sockets: [],
    received: { text: [], binary: [], headers: {} },
    close: () => new Promise((resolve) => { wss.close(() => { resolve() }) }),
  }
  wss.on('connection', (socket, request) => {
    vendor.sockets.push(socket)
    vendor.received.headers = { ...request.headers }
    socket.on('message', (data, isBinary) => {
      if (isBinary) vendor.received.binary.push((data as Buffer).byteLength)
      else vendor.received.text.push((data as Buffer).toString('utf8'))
    })
    onConnection?.(socket)
  })
  return new Promise((resolve) => {
    wss.on('listening', () => {
      const address = wss.address()
      if (typeof address === 'object' && address !== null) vendor.url = `ws://127.0.0.1:${String(address.port)}/stt`
      resolve(vendor)
    })
  })
}

afterEach(async () => {
  await Promise.all(servers.splice(0).map(server => new Promise<void>((resolve) => { server.close(() => { resolve() }) })))
})

/** Echo protocol: `{ready:true}` marks readiness, `{seg:...}` carries a segment, `{bye:true}` finishes. */
const protocol: AsrWireProtocol = {
  readyOnOpen: false,
  hello: JSON.stringify({ hello: true }),
  farewell: JSON.stringify({ farewell: true }),
  decode: (message) => {
    const value = message as { ready?: boolean; seg?: AsrSegment; bye?: boolean; fail?: string }
    if (value.ready === true) return [{ kind: 'ready' }]
    if (value.seg !== undefined) return [{ kind: 'segment', segment: value.seg }]
    if (value.bye === true) return [{ kind: 'finished' }]
    if (value.fail !== undefined) return [{ kind: 'error', message: value.fail }]
    return []
  },
}

const segment = (text: string, final = true): AsrSegment => ({ text, startMs: 0, endMs: 10, final })

async function collect(segments: AsyncIterable<AsrSegment>): Promise<AsrSegment[]> {
  const out: AsrSegment[] = []
  for await (const item of segments) out.push(item)
  return out
}

const waitFor = async (predicate: () => boolean): Promise<void> => {
  for (let i = 0; i < 200 && !predicate(); i += 1) await new Promise(resolve => setTimeout(resolve, 5))
  expect(predicate()).toBe(true)
}

describe('openAsrWebSocket', () => {
  it('sends the hello and headers, buffers audio until ready, streams segments, and finishes after the farewell', async () => {
    const vendor = await fakeVendor((socket) => {
      socket.on('message', (data, isBinary) => {
        if (isBinary) return
        const text = (data as Buffer).toString('utf8')
        if (text.includes('hello')) {
          socket.send(JSON.stringify({ ready: true }))
        } else if (text.includes('farewell')) {
          socket.send(JSON.stringify({ seg: segment('late') }))
          socket.send(JSON.stringify({ bye: true }))
          // Frames after the finish are dropped rather than reopening the queue.
          socket.send(JSON.stringify({ seg: segment('too late') }))
          socket.send(JSON.stringify({ fail: 'too late' }))
        }
      })
    })
    const controller = new AbortController()
    const stream = await openAsrWebSocket({
      url: vendor.url, headers: { Authorization: 'Bearer probe' }, protocol,
      connectTimeoutMs: 2000, endTimeoutMs: 2000, signal: controller.signal,
    })
    stream.write(new Uint8Array(100))
    vendor.sockets[0]?.send(JSON.stringify({ seg: segment('one', false) }))
    vendor.sockets[0]?.send(JSON.stringify({ seg: segment('one two') }))
    await waitFor(() => vendor.received.binary.length === 1)
    await stream.end()
    expect(await collect(stream.segments)).toEqual([segment('one', false), segment('one two'), segment('late')])
    expect(vendor.received.headers['authorization']).toBe('Bearer probe')
    expect(vendor.received.text).toEqual([JSON.stringify({ hello: true }), JSON.stringify({ farewell: true })])
    expect(vendor.received.binary).toEqual([100])
  })

  it('passes the sent-frame count to a farewell function and accepts audio on open when the protocol says so', async () => {
    const vendor = await fakeVendor((socket) => {
      socket.on('message', (data, isBinary) => {
        if (!isBinary && (data as Buffer).toString('utf8').startsWith('END')) socket.send(JSON.stringify({ bye: true }))
      })
    })
    const stream = await openAsrWebSocket({
      url: vendor.url,
      protocol: { readyOnOpen: true, farewell: sent => `END ${String(sent)}`, decode: message => protocol.decode(message) },
      connectTimeoutMs: 2000, endTimeoutMs: 2000, signal: new AbortController().signal,
    })
    stream.write(new Uint8Array(10))
    stream.write(new Uint8Array(20))
    await waitFor(() => vendor.received.binary.length === 2)
    await stream.end()
    await collect(stream.segments)
    expect(vendor.received.text).toEqual(['END 2'])
  })

  it('reports a vendor error frame and an unexpected close as transport failures', async () => {
    const vendor = await fakeVendor((socket) => {
      socket.send(JSON.stringify({ ready: true }))
      socket.on('message', (_data, isBinary) => {
        if (isBinary) socket.send(JSON.stringify({ fail: 'quota' }))
      })
    })
    const stream = await openAsrWebSocket({
      url: vendor.url, protocol, connectTimeoutMs: 2000, endTimeoutMs: 200, signal: new AbortController().signal,
    })
    stream.write(new Uint8Array(4))
    await expect(collect(stream.segments)).rejects.toMatchObject({ code: 'protocol', message: 'quota' })
    await stream.end()

    const dropping = await fakeVendor((socket) => {
      socket.send(JSON.stringify({ ready: true }))
      setTimeout(() => { socket.close(4005, 'quota exceeded') }, 20)
    })
    const dropped = await openAsrWebSocket({
      url: dropping.url, protocol, connectTimeoutMs: 2000, endTimeoutMs: 200, signal: new AbortController().signal,
    })
    await expect(collect(dropped.segments)).rejects.toThrow('4005 quota exceeded')
  })

  it('rejects non-JSON text frames, ends on abort, and resolves end() when the vendor never finishes', async () => {
    const vendor = await fakeVendor((socket) => {
      socket.send(JSON.stringify({ ready: true }))
      socket.on('message', (_data, isBinary) => { if (isBinary) socket.send('not json') })
    })
    const stream = await openAsrWebSocket({
      url: vendor.url, protocol, connectTimeoutMs: 2000, endTimeoutMs: 200, signal: new AbortController().signal,
    })
    stream.write(new Uint8Array(2))
    await expect(collect(stream.segments)).rejects.toMatchObject({ code: 'protocol' })

    const silent = await fakeVendor((socket) => { socket.send(JSON.stringify({ ready: true })) })
    const controller = new AbortController()
    const aborted = await openAsrWebSocket({
      url: silent.url, protocol, connectTimeoutMs: 2000, endTimeoutMs: 100, signal: controller.signal,
    })
    const segments = collect(aborted.segments)
    controller.abort()
    expect(await segments).toEqual([])
    await aborted.end()

    const quiet = await fakeVendor((socket) => { socket.send(JSON.stringify({ ready: true })) })
    const timing = await openAsrWebSocket({
      url: quiet.url, protocol, connectTimeoutMs: 2000, endTimeoutMs: 50, signal: new AbortController().signal,
    })
    await timing.end()
    await expect(collect(timing.segments)).rejects.toThrow('end timeout')
  })

  it('rejects when the vendor closes during connect, when readiness times out, or when already aborted', async () => {
    const refusing = await fakeVendor((socket) => { socket.close(4001, 'unauthorized') })
    await expect(openAsrWebSocket({
      url: refusing.url, protocol, connectTimeoutMs: 2000, endTimeoutMs: 200, signal: new AbortController().signal,
    })).rejects.toThrow('4001 unauthorized')

    const mute = await fakeVendor()
    await expect(openAsrWebSocket({
      url: mute.url, protocol, connectTimeoutMs: 50, endTimeoutMs: 200, signal: new AbortController().signal,
    })).rejects.toBeInstanceOf(AsrTransportError)

    const controller = new AbortController()
    controller.abort(new Error('gone'))
    await expect(openAsrWebSocket({
      url: mute.url, protocol, connectTimeoutMs: 50, endTimeoutMs: 200, signal: controller.signal,
    })).rejects.toThrow('gone')
    const bare = new AbortController()
    bare.abort()
    await expect(openAsrWebSocket({
      url: mute.url, protocol, connectTimeoutMs: 50, endTimeoutMs: 200, signal: bare.signal,
    })).rejects.toMatchObject({ name: 'AbortError' })
  })
})

describe('openAsrWebSocket edge cases', () => {
  it('drops facts that follow a finish within the same vendor frame', async () => {
    const vendor = await fakeVendor()
    const stream = await openAsrWebSocket({
      url: vendor.url, protocol: { ...protocol, readyOnOpen: true, decode: () => [{ kind: 'finished' }, { kind: 'segment', segment: segment('late') }] },
      connectTimeoutMs: 2000, endTimeoutMs: 200, signal: new AbortController().signal,
    })
    vendor.sockets[0]?.send('{}')
    expect(await collect(stream.segments)).toEqual([])
    await stream.end()
  })
  it('shares one farewell and settles pending end on abort', async () => {
    const vendor = await fakeVendor((socket) => { socket.send(JSON.stringify({ ready: true })) })
    const abort = new AbortController()
    const stream = await openAsrWebSocket({ url: vendor.url, protocol, connectTimeoutMs: 2000, endTimeoutMs: 30_000, signal: abort.signal })
    const first = stream.end()
    expect(stream.end()).toBe(first)
    stream.write(new Uint8Array(4))
    await waitFor(() => vendor.received.text.some(text => text.includes('farewell')))
    abort.abort()
    await first
    expect(vendor.received.binary).toEqual([])
    expect(vendor.received.text.filter(text => text.includes('farewell'))).toHaveLength(1)
  })

  it('contains decoder exceptions and fails the consumer', async () => {
    const vendor = await fakeVendor()
    const stream = await openAsrWebSocket({ url: vendor.url, protocol: { ...protocol, readyOnOpen: true, decode: () => { throw new Error('invalid words') } }, connectTimeoutMs: 2000, endTimeoutMs: 200, signal: new AbortController().signal })
    vendor.sockets[0]?.send('{}')
    await expect(collect(stream.segments)).rejects.toThrow('invalid words')
    await stream.end()
  })
  it('ignores frames before readiness, drops writes after close, and reports reasonless closes', async () => {
    const vendor = await fakeVendor((socket) => {
      socket.send(JSON.stringify({ seg: segment('early') }))
      socket.send(JSON.stringify({ ready: true }))
      socket.on('message', (_data, isBinary) => { if (isBinary) { socket.send(Buffer.from([1])); socket.close(4000) } })
    })
    const stream = await openAsrWebSocket({
      url: vendor.url, protocol, connectTimeoutMs: 2000, endTimeoutMs: 200, signal: new AbortController().signal,
    })
    stream.write(new Uint8Array(1))
    await expect(collect(stream.segments)).rejects.toMatchObject({ code: 'closed', message: 'vendor closed the stream (4000)' })
    stream.write(new Uint8Array(1))
    await stream.end()

    const refusing = await fakeVendor((socket) => { socket.close(4001) })
    await expect(openAsrWebSocket({
      url: refusing.url, protocol, connectTimeoutMs: 2000, endTimeoutMs: 200, signal: new AbortController().signal,
    })).rejects.toMatchObject({ message: 'vendor closed the connection (4001)' })

    const controller = new AbortController()
    controller.abort('stop')
    await expect(openAsrWebSocket({
      url: refusing.url, protocol, connectTimeoutMs: 50, endTimeoutMs: 200, signal: controller.signal,
    })).rejects.toMatchObject({ code: 'connect', message: 'stop' })
  })
})

describe('AsrSegmentQueue', () => {
  it('drains queued segments, then ends or throws once, ignoring later pushes and failures', async () => {
    const queue = new AsrSegmentQueue()
    queue.push(segment('a'))
    queue.fail(new Error('first'))
    queue.push(segment('b'))
    queue.fail(new Error('second'))
    const seen: AsrSegment[] = []
    await expect((async () => { for await (const item of queue) seen.push(item) })()).rejects.toThrow('first')
    expect(seen).toEqual([segment('a')])
    const ended = new AsrSegmentQueue()
    ended.finish()
    ended.push(segment('c'))
    expect(await collect(ended)).toEqual([])
  })
})

describe('segmentsBySpeaker', () => {
  it('splits runs at speaker changes and joins with the requested joiner', () => {
    expect(segmentsBySpeaker([
      { text: 'hello', startMs: 0, endMs: 100, speaker: 'A' },
      { text: 'there', startMs: 100, endMs: 200, speaker: 'A' },
      { text: 'hi', startMs: 300, endMs: 400, speaker: 'B' },
    ], true)).toEqual([
      { text: 'hello there', speaker: 'A', startMs: 0, endMs: 200, final: true },
      { text: 'hi', speaker: 'B', startMs: 300, endMs: 400, final: true },
    ])
    expect(segmentsBySpeaker([{ text: ' a', startMs: 0, endMs: 1 }, { text: ' b', startMs: 1, endMs: 2 }], false, '')).toEqual([
      { text: 'a b', startMs: 0, endMs: 2, final: false },
    ])
    expect(segmentsBySpeaker([], true)).toEqual([])
    expect(segmentsBySpeaker([{ text: '  ', startMs: 0, endMs: 1 }], true)).toEqual([])
  })
})
