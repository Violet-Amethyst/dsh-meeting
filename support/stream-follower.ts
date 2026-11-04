/** A bounded frame queue for one `@Remote({ mode: 'stream' })` generation. */
import { Deque } from '@deepseek-ai/dsh-deque'

/**
 * Slow followers fail explicitly instead of growing the Host's memory; a later
 * attachment recovers from the owner's snapshot. Frames are measured as their
 * UTF-8 JSON size, the size they occupy on the wire.
 */
export class RemoteStreamFollower<Frame> {
  private readonly queue = new Deque<{ frame: Frame; bytes: number }>()
  private bytes = 0
  private wake: (() => void) | undefined
  private closed = false
  private finished = false
  private failure: Error | undefined

  /**
   * @param maxBytes - maximum queued UTF-8 bytes for this follower.
   * @param overflowMessage - failure delivered to the reader once the bound is exceeded.
   */
  constructor(private readonly maxBytes: number, private readonly overflowMessage: string) {}

  /**
   * Queue a frame or fail this follower when its byte limit is exceeded.
   * @param frame - next ordered frame.
   */
  push(frame: Frame): void {
    if (this.closed || this.finished) return
    const bytes = Buffer.byteLength(JSON.stringify(frame), 'utf8')
    if (this.bytes + bytes > this.maxBytes) {
      this.failure = new Error(this.overflowMessage)
      this.close()
      return
    }
    this.queue.pushBack({ frame, bytes })
    this.bytes += bytes
    this.wake?.()
  }

  /** Finish after delivering every queued frame. */
  finish(): void {
    this.finished = true
    this.wake?.()
  }

  /** Stop this follower without stopping the stream's owner. */
  close(): void {
    this.closed = true
    this.queue.clear()
    this.bytes = 0
    this.wake?.()
  }

  /**
   * Drain until detached, finished, or failed.
   * @param signal - Remote generation cancellation.
   * @returns ordered frames.
   */
  async *read(signal: AbortSignal): AsyncIterable<Frame> {
    const abort = (): void => { this.close() }
    signal.addEventListener('abort', abort, { once: true })
    if (signal.aborted) abort()
    try {
      while (!this.closed) {
        const next = this.queue.popFront()
        if (next !== undefined) {
          this.bytes -= next.bytes
          yield next.frame
        } else {
          if (this.finished) break
          await new Promise<void>((resolve) => { this.wake = resolve })
          this.wake = undefined
        }
      }
      if (this.failure !== undefined) throw this.failure
    } finally {
      signal.removeEventListener('abort', abort)
      this.close()
    }
  }
}
