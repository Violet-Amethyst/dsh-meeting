/**
 * Shared WebSocket transport for vendor streaming providers: one socket, binary
 * PCM frames out, JSON text frames in, decoded by a vendor-owned protocol.
 *
 * Node's global `WebSocket` is undici's, so the process-wide proxy dispatcher
 * installed by `dsh-http-proxy` routes it like every other outbound request.
 *
 * @module @deepseek-ai/dsh-asr/ws-stream
 */

import type { AsrSegment, AsrStream } from './types.ts'

/** One fact a vendor protocol decoded from a text frame. */
export type AsrWireEvent =
  | { readonly kind: 'ready' }
  | { readonly kind: 'segment'; readonly segment: AsrSegment }
  | { readonly kind: 'finished' }
  | { readonly kind: 'error'; readonly message: string }

/** The vendor-specific half of a WebSocket transcription session. */
export interface AsrWireProtocol {
  /** Text frame sent once the socket opens, before any audio; absent when the URL carries the configuration. */
  readonly hello?: string
  /** Encode a PCM frame when the vendor doesn't accept raw binary audio. */
  encodeAudio?(pcm16: Uint8Array): string | Uint8Array
  /** Binary frame to send before the first PCM frame, such as a streaming WAV header. */
  readonly audioHeader?: Uint8Array
  /** Whether audio may flow as soon as the socket opens; otherwise audio waits for a decoded `ready`. */
  readonly readyOnOpen: boolean
  /** Frame telling the vendor no more audio follows; a function receives how many audio frames were sent. */
  readonly farewell: string | Uint8Array | ((sentFrames: number) => string | Uint8Array)
  /**
   * Interpret one parsed JSON text frame.
   * @param message - the frame's JSON value.
   * @returns the facts it carried, in order; an unrecognized frame decodes to none.
   */
  decode(message: unknown): readonly AsrWireEvent[]
  /**
   * Text frame that replaces the favoured vocabulary mid-stream; absent when the vendor cannot change it.
   * @param vocabulary - the complete new list.
   * @returns the frame to send.
   */
  vocabularyUpdate?(vocabulary: readonly string[]): string
}

/** Connection facts and bounds for one vendor session. */
export interface AsrWebSocketOptions {
  readonly url: string
  /** Request headers such as `Authorization`. */
  readonly headers?: Readonly<Record<string, string>>
  readonly protocol: AsrWireProtocol
  /** Milliseconds allowed from connect until the vendor accepts audio. */
  readonly connectTimeoutMs: number
  /** Milliseconds allowed after the farewell for the vendor to flush its final results. */
  readonly endTimeoutMs: number
  /** Consumer cancellation; aborting closes the socket and ends the segment iterable. */
  readonly signal: AbortSignal
}

/**
 * Node's global `WebSocket` (undici) accepts request headers in its second
 * argument; the DOM declaration this program compiles against does not, so the
 * constructor is retyped to the runtime it actually is.
 */
type NodeWebSocketConstructor = new (url: string, init: { readonly headers?: Readonly<Record<string, string>> }) => WebSocket

/**
 * Frames arrive as Node buffers whose backing store is always an
 * `ArrayBuffer`; the DOM `send` signature refuses the wider `ArrayBufferLike`.
 */
const asFrame = (bytes: Uint8Array): Uint8Array<ArrayBuffer> => bytes as Uint8Array<ArrayBuffer>

/** Unbounded producer/consumer queue that ends once or fails once; later pushes and failures are dropped. */
export class AsrSegmentQueue implements AsyncIterable<AsrSegment> {
  private readonly items: AsrSegment[] = []
  private wake: (() => void) | undefined
  private done = false
  private failure: Error | undefined

  /**
   * Queue one segment for the consumer.
   * @param segment - next segment; ignored once the queue ended.
   */
  push(segment: AsrSegment): void {
    if (this.done) return
    this.items.push(segment)
    this.wake?.()
  }

  /** End the iterable after the queued segments drain. */
  finish(): void {
    this.done = true
    this.wake?.()
  }

  /**
   * End the iterable with a failure once the queued segments drain.
   * @param error - failure thrown to the consumer; ignored once ended.
   */
  fail(error: Error): void {
    if (this.done) return
    this.failure = error
    this.finish()
  }

  async *[Symbol.asyncIterator](): AsyncIterator<AsrSegment> {
    for (;;) {
      const next = this.items.shift()
      if (next !== undefined) { yield next; continue }
      if (this.done) break
      await new Promise<void>((resolve) => { this.wake = resolve })
      this.wake = undefined
    }
    if (this.failure !== undefined) throw this.failure
  }
}

/** Failure of the vendor connection or protocol; `code` names the phase. */
export class AsrTransportError extends Error {
  /**
   * @param code - which phase failed.
   * @param message - vendor or transport detail.
   */
  constructor(readonly code: 'connect' | 'protocol' | 'closed', message: string) {
    super(message)
    this.name = 'AsrTransportError'
  }
}

/**
 * Connect to a vendor endpoint and resolve once it accepts audio.
 * @param options - endpoint, protocol, bounds, and cancellation.
 * @returns the open stream; rejects when the socket fails, the vendor refuses, or readiness times out.
 */
export function openAsrWebSocket(options: AsrWebSocketOptions): Promise<AsrStream> {
  const { protocol, signal } = options
  if (signal.aborted) return Promise.reject(signal.reason instanceof Error ? signal.reason : new AsrTransportError('connect', String(signal.reason)))
  const queue = new AsrSegmentQueue()
  let ready = false
  let sentFrames = 0
  let finished = false
  let closed = false
  let onFinished: (() => void) | undefined
  let ending: Promise<void> | undefined
  const socket = new (WebSocket as unknown as NodeWebSocketConstructor)(options.url, { headers: { ...options.headers } })
  socket.binaryType = 'arraybuffer'
  const send = (value: string | Uint8Array): void => socket.send(typeof value === 'string' ? value : asFrame(value))

  const close = (code: number, reason: string): void => {
    if (closed) return
    closed = true
    signal.removeEventListener('abort', abort)
    if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) socket.close(code, reason)
    queue.finish()
    onFinished?.()
  }
  const fail = (error: AsrTransportError): void => {
    queue.fail(error)
    close(1000, error.code)
    onFinished?.()
  }
  const abort = (): void => { close(1000, 'aborted') }
  signal.addEventListener('abort', abort, { once: true })

  const handle = (event: AsrWireEvent): void => {
    switch (event.kind) {
      case 'ready':
        ready = true
        break
      case 'segment':
        queue.push(event.segment)
        break
      case 'finished':
        finished = true
        onFinished?.()
        close(1000, 'finished')
        break
      case 'error':
        fail(new AsrTransportError('protocol', event.message))
        break
    }
  }

  socket.addEventListener('message', (message) => {
    if (typeof message.data !== 'string') return
    let parsed: unknown
    try {
      parsed = JSON.parse(message.data)
    } catch (error) {
      fail(new AsrTransportError('protocol', `vendor sent a non-JSON text frame: ${String(error)}`))
      return
    }
    try {
      for (const event of protocol.decode(parsed)) {
        if (closed) break
        handle(event)
      }
    } catch (error) {
      fail(new AsrTransportError('protocol', `vendor frame could not be decoded: ${String(error)}`))
    }
  })
  socket.addEventListener('close', (event) => {
    if (closed || finished) { close(event.code, event.reason); return }
    fail(new AsrTransportError('closed', `vendor closed the stream (${String(event.code)}${event.reason === '' ? '' : ` ${event.reason}`})`))
  })

  const stream: AsrStream = {
    write: (pcm16) => {
      if (closed || ending !== undefined) return
      if (sentFrames === 0 && protocol.audioHeader !== undefined) send(protocol.audioHeader)
      send(protocol.encodeAudio?.(pcm16) ?? pcm16)
      sentFrames += 1
    },
    end: () => ending ??= new Promise<void>((resolve) => {
      if (closed) { resolve(); return }
      const timer = setTimeout(() => { fail(new AsrTransportError('protocol', 'vendor did not flush final results before end timeout')) }, options.endTimeoutMs)
      onFinished = () => { clearTimeout(timer); resolve() }
      const farewell = typeof protocol.farewell === 'function' ? protocol.farewell(sentFrames) : protocol.farewell
      send(farewell)
    }),
    segments: queue,
    ...protocol.vocabularyUpdate === undefined ? {} : {
      updateVocabulary: (vocabulary: readonly string[]) => {
        if (closed || ending !== undefined || socket.readyState !== WebSocket.OPEN) return
        socket.send((protocol.vocabularyUpdate as NonNullable<AsrWireProtocol['vocabularyUpdate']>)(vocabulary))
      },
    },
  }

  return new Promise<AsrStream>((resolve, reject) => {
    const timer = setTimeout(() => {
      const error = new AsrTransportError('connect', `vendor did not accept audio within ${String(options.connectTimeoutMs)} ms`)
      fail(error)
      reject(error)
    }, options.connectTimeoutMs)
    let settled = false
    const settle = (): void => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve(stream)
    }
    socket.addEventListener('open', () => {
      if (protocol.hello !== undefined) socket.send(protocol.hello)
      if (protocol.readyOnOpen) { handle({ kind: 'ready' }); settle() }
    })
    socket.addEventListener('message', () => { if (ready) settle() })
    socket.addEventListener('error', () => {
      // undici's event carries no message; the close event that follows carries the code.
    })
    socket.addEventListener('close', (event) => {
      clearTimeout(timer)
      reject(new AsrTransportError('connect', `vendor closed the connection (${String(event.code)}${event.reason === '' ? '' : ` ${event.reason}`})`))
    })
  })
}

/** One recognized word with its provider speaker label, the unit vendors label speakers on. */
export interface AsrWord {
  readonly text: string
  readonly startMs: number
  readonly endMs: number
  readonly speaker?: string
}

/**
 * Fold word-level results into segments that change at speaker boundaries.
 * @param words - words in time order.
 * @param final - whether the produced segments are committed.
 * @param joiner - text placed between words; vendors that tokenize with leading spaces pass `''`.
 * @returns one segment per run of consecutive words sharing a speaker; empty input yields none.
 */
export function segmentsBySpeaker(words: readonly AsrWord[], final: boolean, joiner = ' '): AsrSegment[] {
  const segments: AsrSegment[] = []
  let run: AsrWord[] = []
  const flush = (): void => {
    const first = run[0]
    const last = run.at(-1)
    if (first === undefined || last === undefined) return
    const text = run.map(word => word.text).join(joiner).trim()
    if (text.length > 0) {
      segments.push({
        text, ...first.speaker === undefined ? {} : { speaker: first.speaker }, startMs: first.startMs, endMs: last.endMs, final,
      })
    }
    run = []
  }
  for (const word of words) {
    const current = run[0]
    if (current !== undefined && current.speaker !== word.speaker) flush()
    run.push(word)
  }
  flush()
  return segments
}
