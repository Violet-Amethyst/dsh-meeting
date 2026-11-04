/** The meeting Definition folds `meeting/*` events into transcripts; the builder orders them by start. */
import { describe, expect, it } from 'vitest'
import type { Context } from '@deepseek-ai/cordis'
import type { SessionLiveEventEntry } from '@deepseek-ai/dsh-api-session-controller/client'
import { ConversationNodeAssembler, type ConversationNodeDefinition, type ConversationViewDefinition } from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { SessionEvent } from '@deepseek-ai/dsh-session/types'
import type { MeetingId } from '@deepseek-ai/dsh-api-meeting-controller/types'
import { EMPTY_MEETING_SNAPSHOT, MeetingSnapshotBuilder, meetingDefinition, meetingViewDefinition, registerMeetingConversation } from '../src/client/meeting-definitions.ts'
import type { MeetingConversationViewNode, MeetingSnapshot } from '../src/client/meeting-contract.ts'

function at(seq: number, type: string, data: unknown): SessionLiveEventEntry {
  return { type: 'event', event: { seq, time: 1_700_000_000_000 + seq, type, data } as unknown as SessionEvent }
}

const m1 = 'm1' as MeetingId
const m2 = 'm2' as MeetingId

function assemble(events: readonly SessionLiveEventEntry[]): MeetingSnapshot {
  const assembler = new ConversationNodeAssembler(
    { entries: (): readonly ConversationNodeDefinition[] => [meetingDefinition], fallbackEntry: () => undefined },
    { entries: (): readonly ConversationViewDefinition[] => [meetingViewDefinition] },
  )
  assembler.replaceWindow(events, false)
  assembler.activateTarget('meeting')
  assembler.flush()
  return assembler.get('meeting') as MeetingSnapshot
}

describe('meeting Definition', () => {
  it('starts on meeting/start, appends segments, closes on stop, and ignores foreign events', () => {
    const snapshot = assemble([
      at(1, 'meeting/start', { meetingId: m1, provider: 'xai', providerLabel: 'xAI', language: 'en', sources: { mic: true, others: true } }),
      at(2, 'meeting/segment', { meetingId: m1, source: 'mic', speaker: 'me', text: 'Hello', startMs: 0, endMs: 500 }),
      at(3, 'turn/start', { turn: 1 }),
      at(4, 'meeting/segment', { meetingId: m1, source: 'others', speaker: 'S1', text: 'Hi', startMs: 600, endMs: 900 }),
      at(5, 'meeting/stop', { meetingId: m1, reason: 'error', segments: 2, error: 'vendor closed' }),
      at(6, 'meeting/start', { meetingId: m2, provider: 'xai', providerLabel: 'xAI', sources: { mic: true, others: false } }),
    ])
    expect(snapshot).toEqual({ meetings: [
      {
        meetingId: m1, provider: 'xai', providerLabel: 'xAI', language: 'en', startedAt: 1_700_000_000_001,
        stoppedAt: 1_700_000_000_005, stopReason: 'error', error: 'vendor closed',
        segments: [
          { seq: 2, source: 'mic', speaker: 'me', text: 'Hello', startMs: 0, endMs: 500 },
          { seq: 4, source: 'others', speaker: 'S1', text: 'Hi', startMs: 600, endMs: 900 },
        ],
      },
      { meetingId: m2, provider: 'xai', providerLabel: 'xAI', startedAt: 1_700_000_000_006, segments: [] },
    ] })
    expect(meetingViewDefinition.isActive?.(snapshot)).toBe(true)
    expect(meetingViewDefinition.isActive?.(EMPTY_MEETING_SNAPSHOT)).toBe(false)
    expect(assemble([at(1, 'turn/start', { turn: 1 })])).toEqual(EMPTY_MEETING_SNAPSHOT)
  })

  it('refuses to start on another event, keeps state on unrelated updates, and hides a Context without state', () => {
    const context = { key: 'k', kind: 'meeting', id: m1, matches: [], start: undefined, state: undefined, current: new Map() }
    expect(() => meetingDefinition.start(context, { event: { type: 'turn/start', seq: 1, time: 1, data: { turn: 1 } } as never, role: 'start', location: { kind: 'session' } }, { previous: () => undefined }))
      .toThrow('started on turn/start')
    const state = { meetingId: m1, provider: 'p', providerLabel: 'P', startedAt: 1, segments: [] }
    expect(meetingDefinition.update({ ...context, state }, { event: { type: 'meeting/stop', seq: 2, time: 2, data: { meetingId: m1, reason: 'user', segments: 0 } } as never, role: 'update', location: { kind: 'session' } }))
      .toEqual({ ...state, stoppedAt: 2, stopReason: 'user' })
    expect(meetingDefinition.update({ ...context, state }, { event: { type: 'turn/start', seq: 3, time: 3, data: { turn: 1 } } as never, role: 'update', location: { kind: 'session' } })).toBe(state)
    expect(meetingDefinition.buildViewNode?.(context)).toBeNull()
  })

  it('orders builder snapshots by start time and replaces changed nodes', () => {
    const builder = new MeetingSnapshotBuilder()
    const node = (id: MeetingId, startedAt: number, segments = 0): MeetingConversationViewNode => ({
      key: id, kind: 'meeting', id, target: 'meeting',
      data: { meetingId: id, provider: 'p', providerLabel: 'P', startedAt, segments: Array.from({ length: segments }, (_, index) => ({ seq: index, source: 'mic', speaker: 'me', text: 'x', startMs: 0, endMs: 1 })) },
    })
    expect(builder.empty).toBe(EMPTY_MEETING_SNAPSHOT)
    expect(builder.replace({ nodes: [node(m2, 20), node(m1, 10)] }).meetings.map(meeting => meeting.meetingId)).toEqual([m1, m2])
    expect(builder.apply({ upserts: [node(m2, 20, 3)] }).meetings[1]?.segments).toHaveLength(3)
    expect(builder.replace({ nodes: [] })).toEqual({ meetings: [] })
  })

  it('registers the Definition and the target on uiConversation', () => {
    const registered: string[] = []
    registerMeetingConversation({ uiConversation: {
      events: { register: (definition: ConversationNodeDefinition) => { registered.push(`event:${definition.kind}`); return () => {} } },
      views: { register: (definition: ConversationViewDefinition) => { registered.push(`view:${definition.target}`); return () => {} } },
    } } as unknown as Context)
    expect(registered).toEqual(['event:meeting', 'view:meeting'])
  })
})
