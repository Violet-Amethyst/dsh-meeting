/** Stream followers drain on finish, fail on overflow, and discard queued data on detach. */
import { describe, expect, it, vi } from 'vitest'
import { RemoteStreamFollower } from '../src/stream-follower.ts'

interface Frame { type: 'output'; sequence: number; data: string }
const frame: Frame = { type: 'output', sequence: 1, data: '终端' }
const signal = (): AbortSignal => new AbortController().signal
const follow = (maxBytes: number): RemoteStreamFollower<Frame> => new RemoteStreamFollower(maxBytes, 'follower overflowed; reconnect to recover')

describe('RemoteStreamFollower', () => {
  it('accepts the exact byte limit and restores capacity after each frame is consumed', async () => {
    const follower = follow(Buffer.byteLength(JSON.stringify(frame), 'utf8'))
    const stream = follower.read(signal())[Symbol.asyncIterator]()
    try {
      follower.push(frame)
      expect(await stream.next()).toEqual({ done: false, value: frame })
      follower.push(frame)
      follower.finish()
      follower.push({ ...frame, sequence: 2 })
      expect(await stream.next()).toEqual({ done: false, value: frame })
      expect(await stream.next()).toEqual({ done: true, value: undefined })
    } finally { follower.close(); await stream.return?.() }
  })

  it('fails accumulated overflow using encoded byte size', async () => {
    const follower = follow(Buffer.byteLength(JSON.stringify(frame), 'utf8'))
    follower.push(frame)
    follower.push(frame)
    await expect(follower.read(signal())[Symbol.asyncIterator]().next()).rejects.toThrow('reconnect to recover')
  })

  it('discards queued data when detached and ignores later output', async () => {
    const follower = follow(1000)
    follower.push(frame)
    follower.close()
    follower.push(frame)
    expect(await follower.read(signal())[Symbol.asyncIterator]().next()).toEqual({ done: true, value: undefined })
  })

  it('does not deliver buffered output to an already-aborted request', async () => {
    const follower = follow(1000)
    follower.push(frame)
    const abort = new AbortController()
    abort.abort()
    expect(await follower.read(abort.signal)[Symbol.asyncIterator]().next()).toEqual({ done: true, value: undefined })
  })

  it('wakes a waiting reader for output and then for graceful completion', async () => {
    const follower = follow(1000)
    const stream = follower.read(signal())[Symbol.asyncIterator]()
    try {
      const reading = stream.next()
      follower.push(frame)
      expect(await reading).toEqual({ done: false, value: frame })
      const finishing = stream.next()
      follower.finish()
      expect(await finishing).toEqual({ done: true, value: undefined })
    } finally { follower.close(); await stream.return?.() }
  })

  it('wakes a waiting reader on cancellation and releases the abort listener', async () => {
    const follower = follow(1000)
    const abort = new AbortController()
    const remove = vi.spyOn(abort.signal, 'removeEventListener')
    const stream = follower.read(abort.signal)[Symbol.asyncIterator]()
    try {
      const reading = stream.next()
      abort.abort()
      expect(await reading).toEqual({ done: true, value: undefined })
      expect(remove).toHaveBeenCalledWith('abort', expect.any(Function))
    } finally { follower.close(); await stream.return?.() }
  })

  it('closes the follower when its consumer returns before EOF', async () => {
    const follower = follow(1000)
    const stream = follower.read(signal())[Symbol.asyncIterator]()
    follower.push(frame)
    await stream.next()
    await stream.return?.()
    follower.push(frame)
    expect(await follower.read(signal())[Symbol.asyncIterator]().next()).toEqual({ done: true, value: undefined })
  })
})
