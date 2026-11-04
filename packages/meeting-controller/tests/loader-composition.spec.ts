// Proves the meeting controller composes through a real cordis.yml booted by
// the Loader: a provider registered on the seam transcribes into durable
// Session events that the projection folds and the model context renders.
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import Loader from '@deepseek-ai/cordis-plugin-loader'
import Include from '@deepseek-ai/cordis-plugin-include'
import { Session, SessionId } from '@deepseek-ai/dsh-session'
import AgentRegistry from '@deepseek-ai/dsh-agent'
import type { Agent } from '@deepseek-ai/dsh-agent'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import TypertRegistry from '@deepseek-ai/dsh-typert-registry'
import AsrRegistry, { AsrSegmentQueue, asrProviderId, type AsrSegment, type AsrStream } from '@deepseek-ai/dsh-asr'
import MeetingController from '@deepseek-ai/dsh-api-meeting-controller'
import { unsupportedInbox } from '@deepseek-ai/dsh-agent-loop-testkit'

let root: string | undefined
let context: Context | undefined

afterEach(async () => {
  await context?.fiber.dispose()
  context = undefined
  if (root !== undefined) await rm(root, { recursive: true, force: true })
  root = undefined
})

/** The one stream the fake provider hands out, fed by the test. */
const queue = new AsrSegmentQueue()
const fakeStream: AsrStream = {
  write: () => {},
  end: () => { queue.finish(); return Promise.resolve() },
  get segments(): AsyncIterable<AsrSegment> { return queue },
}

/** A provider plugin composed like a vendor package would be. */
const FakeAsrProvider = {
  name: 'asr-fake',
  inject: ['asr'],
  apply(ctx: Context): void {
    ctx.asr.register({ id: asrProviderId('fake'), label: 'Fake', credentialRef: 'FAKE_KEY', open: () => Promise.resolve(fakeStream) })
  },
}

async function agent(ctx: Context): Promise<Agent> {
  const scope = ctx.plugin(() => {})
  const id = SessionId('meeting-loader-agent')
  const session = Session.create(id)
  const value: Agent = {
    id, options: {}, session, inbox: unsupportedInbox(),
    status: 'idle', ctx: scope.ctx,
    followup: () => {}, steer: () => {}, inject: () => {}, send: () => {}, cancel() {},
    runMaintenance: task => task(new AbortController().signal),
    whenIdle: () => Promise.resolve(),
  }
  await ctx.agents.register(value)
  return value
}

async function boot(configLines: readonly string[]): Promise<Context> {
  root = await mkdtemp(join(tmpdir(), 'dsh-meeting-loader-'))
  const configPath = join(root, 'cordis.yml')
  await writeFile(configPath, [
    "- name: '@deepseek-ai/dsh-agent'",
    "- name: '@deepseek-ai/dsh-system-prompt'",
    "- name: '@deepseek-ai/dsh-session-projection'",
    "- name: '@deepseek-ai/dsh-typert-registry'",
    "- name: '@deepseek-ai/dsh-asr'",
    "- name: 'test:asr-fake'",
    "- name: '@deepseek-ai/dsh-api-meeting-controller'",
    // Recordings stay in this test's directory, never the user's harness home.
    ...configLines.length > 0 ? ['  config:', ...configLines, `    meetingsRoot: ${JSON.stringify(join(root, 'meetings'))}`] : [],
    '',
  ].join('\n'))
  const ctx = new Context()
  context = ctx
  ctx.baseUrl = pathToFileURL(root).href + '/'
  await ctx.plugin(Loader)
  ctx.loader.builtins.include = Include
  const modules = new Map<string, unknown>([
    ['@deepseek-ai/dsh-agent', AgentRegistry],
    ['@deepseek-ai/dsh-system-prompt', SystemPrompt],
    ['@deepseek-ai/dsh-session-projection', SessionProjectionRegistry],
    ['@deepseek-ai/dsh-typert-registry', TypertRegistry],
    ['@deepseek-ai/dsh-asr', AsrRegistry],
    ['test:asr-fake', FakeAsrProvider],
    ['@deepseek-ai/dsh-api-meeting-controller', MeetingController],
  ])
  ctx.loader.internal = {
    version: 'v2',
    async import(specifier: string) {
      if (!modules.has(specifier)) throw new Error(`unexpected Loader import: ${specifier}`)
      return modules.get(specifier)
    },
  } as unknown as NonNullable<typeof ctx.loader.internal>
  await ctx.loader.create({ name: 'cordis:include', config: { path: pathToFileURL(configPath).href } })
  await ctx.loader.await()
  for (const entry of ctx.loader.entries()) await entry.fiber?.await()
  return ctx
}

describe('meeting-controller real Loader composition through cordis.yml', () => {
  it('records a meeting into the Session log, folds it, and renders the transcript context', async () => {
    const ctx = await boot(['    defaultProvider: fake', '    defaultLanguage: en'])
    expect(ctx.meetingController.environment()).toEqual({ providers: [{ id: 'fake', label: 'Fake', credentialRef: 'FAKE_KEY' }], defaultProvider: 'fake', defaultLanguage: 'en' })
    const owner = await agent(ctx)
    const info = await ctx.meetingController.start(owner, { provider: 'fake', sources: { mic: false, others: true } }, new AbortController().signal)
    queue.push({ text: 'Welcome everyone', speaker: 'A', startMs: 0, endMs: 1200, final: true })
    await new Promise(resolve => setTimeout(resolve, 10))
    const stopped = await ctx.meetingController.stop(owner, info.id)
    expect(stopped.segments).toBe(1)
    const events = owner.session.snapshotEvents().filter(event => event.type.startsWith('meeting/'))
    expect(events.map(event => event.type)).toEqual(['meeting/start', 'meeting/segment', 'meeting/stop'])
    expect(ctx.sessionProjections.stateOf(owner.session, 'meeting')?.meetings[0]?.segments).toEqual([{ speaker: 'S1', text: 'Welcome everyone', startMs: 0, endMs: 1200 }])
    const assembly = await ctx.systemPrompt.assemble({ agent: owner })
    expect(assembly.contexts.find(item => item.name === 'meeting:transcript')?.text).toContain('[0:00:00] S1: Welcome everyone')
  }, 30_000)

  it('fails loading without a default provider', async () => {
    await expect(boot([])).rejects.toThrow('$.defaultProvider missing required value')
  }, 30_000)
})
