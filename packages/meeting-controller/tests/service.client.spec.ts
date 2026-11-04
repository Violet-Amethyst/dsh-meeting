/** The client meeting service: one view per Session, disposed with the plugin. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { ClientRemote } from '@deepseek-ai/dsh-api-gateway/client'
import { apply, inject, type ClientMeetings } from '../src/client/index.ts'

const roots: Context[] = []
afterEach(async () => {
  await Promise.all(roots.splice(0).map(ctx => ctx.fiber.dispose()))
  delete (globalThis as { location?: unknown }).location
})

interface ServiceBench {
  ctx: Context
  meetings: ClientMeetings
  follows: number
  meeting: { createMeetingDirectory: ReturnType<typeof vi.fn> }
}

async function mount(): Promise<ServiceBench> {
  const ctx = new Context()
  roots.push(ctx)
  const state = { follows: 0 }
  const meeting = {
    environment: vi.fn(async () => ({ ok: true, value: { providers: [], defaultProvider: 'fake' } })),
    start: vi.fn(), stop: vi.fn(),
    createMeetingDirectory: vi.fn(async () => ({ ok: true, value: '/home/.dsh/meetings/2026-09-28-1405' })),
    follow: vi.fn(async function* (_sessionId: SessionId, signal?: AbortSignal) {
      state.follows += 1
      yield { type: 'snapshot', sequence: 1, info: null, partials: [] }
      await new Promise<void>((resolve) => { signal?.addEventListener('abort', () => { resolve() }, { once: true }) })
    }),
  }
  const remote = {
    meeting,
    $stream: (options: { open: (signal: AbortSignal) => AsyncIterable<unknown> }) => {
      const abort = new AbortController()
      const iterable = options.open(abort.signal)
      return {
        dispose: () => { abort.abort(); return Promise.resolve() },
        async *[Symbol.asyncIterator]() {
          for await (const value of iterable) yield { generation: 1, value, signal: abort.signal, accept: () => {} }
        },
      }
    },
  }
  ctx.provide('remote', remote as unknown as ClientRemote)
  ctx.provide('remote.meeting', meeting as never)
  expect(inject).toEqual(['remote', 'remote.meeting'])
  const fiber = await ctx.plugin({ inject, apply })
  return { ctx, meetings: ctx.get('meetings') as ClientMeetings, get follows() { return state.follows }, fiber, meeting } as never
}

describe('ClientMeetings', () => {
  it('creates a meeting directory before any Session exists, and surfaces a refusal', async () => {
    const bench = await mount()
    await expect(bench.meetings.createMeetingDirectory()).resolves.toBe('/home/.dsh/meetings/2026-09-28-1405')
    bench.meeting.createMeetingDirectory.mockResolvedValueOnce({ ok: false, error: new Error('disk full') })
    await expect(bench.meetings.createMeetingDirectory()).rejects.toThrow('disk full')
  })

  it('returns one stable view per Session and follows through the Gateway on mount', async () => {
    ;(globalThis as { location?: unknown }).location = { origin: 'https://dsh.example' }
    const bench = await mount()
    const view = bench.meetings.view('s1' as SessionId)
    expect(bench.meetings.view('s1' as SessionId)).toBe(view)
    expect(bench.meetings.view('s2' as SessionId)).not.toBe(view)
    view.mount()
    await expect.poll(() => view.state.getSnapshot().connected).toBe(true)
    expect(bench.follows).toBe(1)
    await bench.ctx.fiber.dispose()
    expect(view.state.getSnapshot().connected).toBe(false)
  })

  it('falls back to a localhost origin outside a page', async () => {
    ;(globalThis as { location?: unknown }).location = { origin: 'null' }
    const bench = await mount()
    const view = bench.meetings.view('s1' as SessionId)
    expect((view as unknown as { options: { origin: string } }).options.origin).toBe('http://localhost')
  })
})
