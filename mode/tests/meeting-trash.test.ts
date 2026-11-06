import test from 'node:test'
import assert from 'node:assert/strict'
import { access, mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import MeetingController from '../../packages/meeting-controller/src/index.ts'
import { MeetingTrash } from '../../packages/meeting-controller/src/meeting-trash.ts'

const DAY = 86_400_000
const exists = (path: string) => access(path).then(() => true, () => false)

async function fixture() {
  const home = await mkdtemp(join(tmpdir(), 'meeting-trash-'))
  const meetings = join(home, 'meetings')
  const sessions = join(home, 'sessions')
  const cwd = join(meetings, '2026-11-04-1000')
  await mkdir(join(cwd, 'recordings'), { recursive: true })
  await writeFile(join(cwd, 'recordings', 'a.wav'), 'audio')
  await mkdir(join(meetings, '.sessions'), { recursive: true })
  await writeFile(join(meetings, '.sessions', 's1.path'), join(cwd, 'recordings'))
  const log = join(sessions, 'project', 's1')
  await mkdir(log, { recursive: true })
  await writeFile(join(log, 'session.v4.jsonl.zstd'), 'log')
  return { home, meetings, sessions, cwd, log, trash: new MeetingTrash(meetings, sessions, 30 * DAY) }
}

test('only a direct, non-reserved child of the meetings root is a meeting directory', async () => {
  const f = await fixture()
  assert.equal(f.trash.ownsMeetingDirectory(f.cwd), true)
  for (const cwd of [undefined, f.meetings, f.home, '/Users/me/project', join(f.meetings, '.trash'), join(f.meetings, 'other'), join(f.cwd, 'recordings'), join(f.meetings, '..', 'elsewhere')]) {
    assert.equal(f.trash.ownsMeetingDirectory(cwd), false, String(cwd))
  }
  await rm(f.home, { recursive: true })
})

test('deleting moves the recordings at once, and the log only once no Agent holds it', async () => {
  const f = await fixture()
  await f.trash.discard('s1', f.cwd, 1000)
  assert.deepEqual(await f.trash.list(), ['s1'])
  assert.equal(await exists(f.cwd), false)
  assert.equal(await exists(join(f.meetings, '.sessions', 's1.path')), false)
  assert.equal(await exists(join(f.meetings, '.trash', 's1', 'meeting', 'recordings', 'a.wav')), true)
  await f.trash.sweep(() => true, 2000, assert.fail)
  assert.equal(await exists(f.log), true)
  await f.trash.sweep(() => false, 2000, assert.fail)
  assert.equal(await exists(f.log), false)
  assert.equal(await exists(join(f.meetings, '.trash', 's1', 'session', 'session.v4.jsonl.zstd')), true)
  assert.equal(await exists(join(f.sessions, 'project')), false)
  await rm(f.home, { recursive: true })
})

test('removing a log keeps a project directory that still holds another Session', async () => {
  const f = await fixture()
  await mkdir(join(f.sessions, 'project', 's2'))
  assert.equal(await f.trash.moveSessionLog('s1'), true)
  assert.deepEqual(await readdir(join(f.sessions, 'project')), ['s2'])
  assert.equal(await f.trash.moveSessionLog('s1'), false)
  await rm(f.home, { recursive: true })
})

test('an entry stays until retention ends, unless an Agent still holds its log', async () => {
  const f = await fixture()
  await f.trash.discard('s1', f.cwd, 0)
  await f.trash.sweep(() => false, 29 * DAY, assert.fail)
  assert.deepEqual(await f.trash.list(), ['s1'])
  await f.trash.sweep(() => true, 31 * DAY, assert.fail)
  assert.deepEqual(await f.trash.list(), ['s1'])
  await f.trash.sweep(() => false, 31 * DAY, assert.fail)
  assert.deepEqual(await f.trash.list(), [])
  await rm(f.home, { recursive: true })
})

test('an unreadable entry is reported and the others still run', async () => {
  const f = await fixture()
  await mkdir(join(f.meetings, '.trash', 'broken'), { recursive: true })
  await f.trash.discard('s1', f.cwd, 0)
  const warnings: string[] = []
  await f.trash.sweep(() => false, 31 * DAY, message => warnings.push(message))
  assert.equal(warnings.length, 1)
  assert.match(warnings[0]!, /broken/u)
  assert.deepEqual(await f.trash.list(), ['broken'])
  await rm(f.home, { recursive: true })
})

function controller(f: Awaited<ReturnType<typeof fixture>>, overrides: { cwd?: string; others?: any[]; owner?: any; agent?: any } = {}) {
  const emitted: unknown[][] = []
  const agents = overrides.agent === undefined ? undefined : overrides.agent
  const self: any = {
    trash: f.trash,
    owners: new Map(overrides.owner === undefined ? [] : [['s1', overrides.owner]]),
    ctx: {
      emit: (...args: unknown[]) => emitted.push(args),
      get: (name: string) => name === 'sessionQuery'
        ? { listSessions: async () => [{ header: { id: 's1', cwd: overrides.cwd ?? f.cwd } }, ...overrides.others ?? []] }
        : name === 'agents' ? { get: () => agents } : undefined,
    },
  }
  return { self, emitted, remove: (id = 's1') => (MeetingController.prototype as any).deleteMeeting.call(self, id) }
}

test('deleting an idle meeting moves everything and tells clients it is gone', async () => {
  const f = await fixture()
  const c = controller(f)
  await c.remove()
  assert.equal(await exists(f.cwd), false)
  assert.equal(await exists(f.log), false)
  assert.deepEqual(c.emitted, [['api-session/removed', 's1']])
  await rm(f.home, { recursive: true })
})

test('deleting a viewed meeting leaves its held log in place for the next Host start', async () => {
  const f = await fixture()
  const c = controller(f, { agent: { status: 'idle' } })
  await c.remove()
  assert.equal(await exists(f.cwd), false)
  assert.equal(await exists(f.log), true)
  assert.deepEqual(c.emitted, [])
  assert.deepEqual(await f.trash.list(), ['s1'])
  await rm(f.home, { recursive: true })
})

test('deletion is refused and changes nothing for active or foreign Sessions', async () => {
  const f = await fixture()
  const refusals: [Parameters<typeof controller>[1], string | undefined, RegExp][] = [
    [{ owner: { meeting: {} } }, undefined, /Stop the recording/u],
    [{ owner: { refining: Promise.resolve() } }, undefined, /re-transcription/u],
    [{ agent: { status: 'running' } }, undefined, /running task/u],
    [{ cwd: '/Users/me/project' }, undefined, /own meeting directory/u],
    [{ others: [{ header: { id: 's2', cwd: f.cwd } }] }, undefined, /Another Session/u],
    [{}, 'missing', /does not exist/u],
  ]
  for (const [overrides, id, message] of refusals) await assert.rejects(controller(f, overrides).remove(id), message)
  assert.equal(await exists(join(f.cwd, 'recordings', 'a.wav')), true)
  assert.equal(await exists(f.log), true)
  assert.deepEqual(await f.trash.list(), [])
  await rm(f.home, { recursive: true })
})
