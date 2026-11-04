// @vitest-environment jsdom
/** Tab type, view entry, Definitions, and copy follow the plugin lifetime. */
import { Context } from '@deepseek-ai/cordis'
import { afterEach, expect, it, vi } from 'vitest'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { SidebarRightTabRegistry } from '@deepseek-ai/dsh-client-ui-sidebar-right/src/client/tab-registry.ts'
import { apply, inject } from '../src/client/index.ts'
import { apply as hostApply } from '../src/index.ts'
import type { MeetingTabInjected, MeetingViewInjected } from '../src/client/face.ts'
import { en, zh } from '../src/client/locales.ts'
import type { MeetingEntryInjected } from '../src/client/MeetingEntry.tsx'
import type { AssistViewInjected } from '../src/client/AssistView.tsx'

const roots: Context[] = []
afterEach(async () => { await Promise.all(roots.splice(0).map(ctx => ctx.fiber.dispose())) })

async function mountPlugin() {
  const ctx = new Context()
  roots.push(ctx)
  const tabs = new SidebarRightTabRegistry(ctx)
  ctx.provide('sidebarRightTabs', tabs)
  interface Entry { name: string; key?: string; id?: string; locale: string; label?: () => string; inject: (id: SessionId) => unknown }
  const entries: Entry[] = []
  const dictionaries = new Map<string, unknown>()
  const definitions: string[] = []
  const targets: string[] = []
  const target = createSnapshotStore<{ meetings: [] } | undefined>(undefined)
  const bindings = new Map<SessionId, { sessionId: SessionId }>()
  const activate = vi.fn()
  const openTabForSession = vi.fn()
  ctx.provide('sidebarRight', { openTabForSession } as never)
  const startMeetingSession = vi.fn(async (beforeOpen: (id: SessionId) => void) => {
    const id = 'new-meeting' as SessionId
    beforeOpen(id)
    return id
  })
  const meetingDrafts = createSnapshotStore<readonly SessionId[]>([])
  ctx.provide('uiWorkspace', { startMeetingSession, meetingDrafts } as never)
  ctx.provide('slots', {
    inject: (_name: string, register: () => () => void) => register(),
    register: (options: Entry, _component: unknown) => {
      entries.push(options)
      return () => { entries.splice(entries.indexOf(options), 1) }
    },
  } as never)
  ctx.provide('locale', {
    bind: () => (key: string, params?: Record<string, string>) => (params === undefined ? key : `${key} ${JSON.stringify(params)}`),
    register: (name: string, values: unknown) => { dictionaries.set(name, values); return () => { dictionaries.delete(name) } },
  } as never)
  const sessionList = createSnapshotStore<{ byId: Record<string, {
    blank: boolean
    projectionValues?: { meeting: { meetingCount: number } }
  }> }>({ byId: {} })
  ctx.provide('sessions', { binding: (id: SessionId) => bindings.get(id), list: sessionList } as never)
  ctx.provide('uiConversation', {
    events: {
      register: (definition: { kind: string }) => {
        definitions.push(definition.kind)
        return () => { definitions.splice(definitions.indexOf(definition.kind), 1) }
      },
    },
    views: {
      register: (definition: { target: string }) => {
        targets.push(definition.target)
        return () => { targets.splice(targets.indexOf(definition.target), 1) }
      },
    },
    binding: () => ({ target: () => target, activate }),
  } as never)
  const view = { state: createSnapshotStore({ phase: 'idle' }) }
  const assistant = { state: createSnapshotStore({ note: { text: '', version: 0, coveredSeq: -1, pinned: false }, mode: 'observe', answers: [], error: null }), mount: vi.fn(() => () => {}), setMode: vi.fn(), save: vi.fn(), refresh: vi.fn() }
  const createMeetingDirectory = vi.fn(async () => '/home/.dsh/meetings/2026-09-28-1405')
  ctx.provide('meetings', { view: vi.fn(() => view), assistant: vi.fn(() => assistant), createMeetingDirectory } as never)
  const describe = vi.fn(async (refs: string[]) => ({ ok: true, value: Object.fromEntries(refs.map(ref => [ref, { configured: ref === 'HAS', writable: true }])) }))
  const set = vi.fn(async (_ref: string, value: string) => (value === 'bad' ? { ok: false, error: { message: 'refused' } } : { ok: true, value: undefined }))
  ctx.provide('remote', { credentials: { describe, set } } as never)
  ctx.provide('remote.credentials', {} as never)
  ctx.provide('remote.session', {} as never)
  const fiber = await ctx.plugin({ inject, apply })
  return {
    ctx, tabs, entries, dictionaries, definitions, targets, target, bindings,
    view, describe, set, fiber, activate, openTabForSession, sessionList, meetingDrafts, startMeetingSession,
  }
}

it('registers the tab type, the view entry, the Definitions, and copy, and removes them on dispose', async () => {
  const h = await mountPlugin()
  hostApply()
  expect(h.dictionaries.get('meeting')).toEqual({ zh, en })
  expect(Object.keys(en).sort()).toEqual(Object.keys(zh).sort())
  expect(h.definitions).toEqual(['meeting'])
  expect(h.targets).toEqual(['meeting'])
  expect(h.tabs.get('meeting')?.id).toBe('@deepseek-ai/dsh-client-ui-meeting')
  expect(h.tabs.get('meeting')?.title('x')).toBe('title')
  const box = h.tabs.guide().find(entry => entry.id === 'start')
  expect(box?.title()).toBe('title')
  expect(box?.description?.()).toBe('description')
  expect(box?.icon).toBeDefined()
  expect(h.entries.map(entry => entry.name)).toEqual([
    'sidebar.right.tab.guide.entry', 'conversation.view', 'conversation.session.header.actions', 'conversation.view', 'sidebar.right.pane.tab',
  ])
  expect(h.entries.find(entry => entry.name === 'conversation.view')?.label?.()).toBe('view')
  await h.fiber.dispose()
  expect(h.tabs.get('meeting')).toBeUndefined()
  expect(h.dictionaries.size).toBe(0)
  // The conversation registries bind their own effect to the registering fiber; the fake here records only the calls.
  expect(h.entries).toEqual([])
})

it('launches the panel only in the new meeting session, once, without starting audio', async () => {
  const h = await mountPlugin()
  const entry = h.entries.find(entry => entry.name === 'sidebar.right.tab.guide.entry')!
  const original = entry.inject('ordinary' as SessionId) as MeetingEntryInjected
  await original.createMeeting()
  expect(h.openTabForSession).toHaveBeenCalledExactlyOnceWith('new-meeting', 'meeting')
  expect(h.activate).not.toHaveBeenCalled()
})

it.each([
  { recorded: true, prepared: false, blank: true, reuse: true },
  { recorded: false, prepared: true, blank: false, reuse: true },
  { recorded: false, prepared: true, blank: true, reuse: true },
  { recorded: false, prepared: false, blank: false, reuse: false },
])('routes the meeting entry using current session state: %j', async ({ recorded, prepared, blank, reuse }) => {
  const h = await mountPlugin()
  const id = 'current' as SessionId
  const entry = h.entries.find(item => item.name === 'sidebar.right.tab.guide.entry')!
  const action = entry.inject(id) as MeetingEntryInjected
  h.sessionList.set({ byId: { [id]: { blank, projectionValues: { meeting: { meetingCount: recorded ? 1 : 0 } } } } })
  h.meetingDrafts.set(prepared ? [id] : [])
  await action.createMeeting()
  expect(h.openTabForSession).toHaveBeenCalledExactlyOnceWith(reuse ? id : 'new-meeting', 'meeting')
  expect(h.startMeetingSession).toHaveBeenCalledTimes(reuse ? 0 : 1)
  if (!reuse) {
    expect(h.startMeetingSession).toHaveBeenCalledWith(expect.any(Function), {
      cwd: '/home/.dsh/meetings/2026-09-28-1405',
      title: expect.stringMatching(/^meetingTitle \{"m":"\d{1,2}","d":"\d{1,2}","HH":"\d{2}","mm":"\d{2}"\}$/u) as string,
    })
  }
  expect(h.activate).not.toHaveBeenCalled()
})

it('injects the transcript target, the meeting model, media services, and credential operations', async () => {
  const h = await mountPlugin()
  const sessionId = 's1' as SessionId
  const viewEntry = h.entries.find(entry => entry.name === 'conversation.view')
  expect(() => viewEntry?.inject(sessionId)).toThrow('unavailable')
  const binding = { sessionId }
  h.bindings.set(sessionId, binding)
  const injected = viewEntry?.inject(sessionId) as MeetingViewInjected
  expect(injected.hooks.transcript.getSnapshot()).toEqual({ meetings: [] })
  h.target.set({ meetings: [] })
  expect(injected.hooks.transcript.getSnapshot()).toBe(h.target.getSnapshot())
  const listener = vi.fn()
  injected.hooks.transcript.subscribe(listener)
  h.target.set({ meetings: [] })
  expect(listener).toHaveBeenCalled()
  const again = viewEntry?.inject(sessionId) as MeetingViewInjected
  expect(again.hooks.transcript).toBe(injected.hooks.transcript)
  const assist = h.entries.find(entry => entry.id === 'assist')!.inject(sessionId) as AssistViewInjected
  expect(assist.hooks.transcript).toBe(injected.hooks.transcript)
  expect(assist.hooks.assistantRecords.getSnapshot()).toEqual([])
  expect(injected.hooks.meetingState).toBe(h.view.state)

  const tabEntry = h.entries.find(entry => entry.name === 'sidebar.right.pane.tab')
  const tab = tabEntry?.inject(sessionId) as MeetingTabInjected
  expect(h.activate).toHaveBeenCalledWith('meeting')
  expect(tab.view).toBe(h.view)
  expect(typeof tab.browser).toBe('function')
  expect(await tab.credentials.describe('HAS')).toEqual({ configured: true, writable: true })
  h.describe.mockResolvedValueOnce({ ok: false, value: {} })
  expect(await tab.credentials.describe('HAS')).toBeUndefined()
  expect(await tab.credentials.store('HAS', 'good')).toBeUndefined()
  expect(await tab.credentials.store('HAS', 'bad')).toBe('refused')
})
