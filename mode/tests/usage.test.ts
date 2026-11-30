import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import type { Context } from '@deepseek-ai/cordis'
import type { GenerateOptions, StreamChunk } from '@deepseek-ai/dsh-llm/types'
import { installMeetingUsage, MeetingUsage } from '../../packages/meeting-controller/src/usage.ts'

test('usage attributes model and tool calls to the owning meeting and survives re-opening the ledger', async () => {
  const root = await mkdtemp(join(tmpdir(), 'meeting-usage-test-'))
  const usage = new MeetingUsage(root, error => { throw error })
  const meeting = { id: 'meeting', header: { cwd: join(root, 'meeting') } }
  const child = { id: 'child', header: { cwd: '/other', origin: 'subagent', parentSession: meeting.id } }
  const ordinary = { id: 'ordinary', header: { cwd: `${root}-other` } }
  const sessions = [meeting, child, ordinary]
  const handlers = new Map<string, Function>()
  const ctx = {
    on: (name: string, fn: Function) => handlers.set(name, fn),
    get: () => ({ get: (id: string) => ({ session: sessions.find(session => session.id === id) }) }),
  } as unknown as Context
  installMeetingUsage(ctx, root, usage, () => false)

  async function* provider(): AsyncIterable<StreamChunk> {
    yield { type: 'usage', usage: { inputTokens: 500, cacheReadTokens: 2, outputTokens: 5 } }
    yield { type: 'usage', usage: { inputTokens: 1000, cacheReadTokens: 10_000, outputTokens: 500 } }
  }
  function use(sessionId: string, plugin?: string): AsyncIterable<StreamChunk> {
    const request = { sessionId, provider: 'deepseek-official', model: 'deepseek-flash',
      messages: plugin ? [{ role: 'user', source: { kind: 'plugin', plugin } }] : [],
    } as GenerateOptions
    return handlers.get('llm/stream')!(request, provider)
  }
  const consume = async (stream: AsyncIterable<StreamChunk>) => {
    for await (const _chunk of stream) { /* Consume the metered response. */ }
  }
  try {
    assert.equal((await usage.report('meeting')).current?.calls, 0)
    await Promise.all([consume(use('meeting', 'meeting-assistant')), consume(use('child')), consume(use('ordinary'))])
    handlers.get('session/event')!(child, { type: 'tool/call' })
    const finish = usage.speech('another', 'recognition', 'bailian', () => 60_000, false, false)
    const active = await usage.report('another')
    assert.equal(active.current?.pending, 1)
    assert.equal(active.current?.cny, 0.0198)
    finish()
    finish()
    const rebuilt = new MeetingUsage(root, error => { throw error })
    await usage.flush()
    const report = await rebuilt.report('meeting')
    assert.deepEqual(report.breakdown.map(row => row.kind), ['chat', 'assist', 'tool'])
    assert.equal(report.current?.calls, 3)
    assert.equal(report.current?.inputTokens, 22_000)
    assert.equal(report.current?.outputTokens, 1000)
    assert.equal(report.current?.unpriced, 1)
    assert.equal(report.current?.usd, 0.00192)
    assert.equal(report.overall.calls, 4)
    assert.equal(report.overall.cny, 0.0198)
    assert.equal(report.overallBreakdown.find(row => row.kind === 'recognition')?.pending, 0)
  } finally {
    await usage.flush()
    await rm(root, { recursive: true, force: true })
  }
})

test('settling while the usage report reads includes a speech call only once', async () => {
  const root = await mkdtemp(join(tmpdir(), 'meeting-usage-test-'))
  const usage = new MeetingUsage(root, error => { throw error })
  try {
    const finish = usage.speech('a', 'refine', 'xai', () => 3_600_000, true, false)
    const reading = usage.report('a')
    finish()
    assert.equal((await reading).current?.calls, 1)
    assert.equal((await usage.report('a')).current?.usd, 0.1)
    const failed = usage.speech('a', 'refine', 'xai', () => 3_600_000, true, false)
    failed(false)
    const report = await usage.report('a')
    assert.equal(report.current?.usd, 0.1)
    assert.equal(report.current?.unpriced, 1)
  } finally {
    await usage.flush()
    await rm(root, { recursive: true, force: true })
  }
})
