import { describe, expect, it } from 'vitest'
import type { SessionEvent } from '@deepseek-ai/dsh-session'
import { formatOffset, meetingProjection, renderTranscript, type MeetingId, type MeetingProjectionState } from '@deepseek-ai/dsh-api-meeting-controller'

const id = 'm1' as MeetingId
let seq = 0
const event = <T extends SessionEvent['type']>(type: T, data: SessionEvent<T>['data'], time = 1000 + seq): SessionEvent<T> =>
  ({ type, seq: ++seq, time, data } as unknown as SessionEvent<T>)

const fold = (events: SessionEvent[]): MeetingProjectionState =>
  events.reduce((state, next) => meetingProjection.apply(state, next), meetingProjection.init({} as never, 0 as never))

describe('meeting projection', () => {
  it('folds start, segments, and stop into records and a client view', () => {
    const state = fold([
      event('meeting/start', { meetingId: id, provider: 'xai', providerLabel: 'xAI', language: 'en', sources: { mic: true, others: true } }, 5000),
      event('meeting/segment', { meetingId: id, source: 'mic', speaker: 'me', text: 'Hello', startMs: 0, endMs: 800 }),
      event('turn/start', { turn: 1 }),
      event('meeting/segment', { meetingId: id, source: 'others', speaker: 'S1', text: 'Hi there', startMs: 1200, endMs: 2000 }),
      event('meeting/segment', { meetingId: 'unknown' as MeetingId, source: 'others', speaker: 'S1', text: 'lost', startMs: 0, endMs: 1 }),
    ])
    expect(state.meetings).toEqual([{
      meetingId: id, provider: 'xai', providerLabel: 'xAI', language: 'en', startedAt: 5000,
      segments: [{ speaker: 'me', text: 'Hello', startMs: 0, endMs: 800 }, { speaker: 'S1', text: 'Hi there', startMs: 1200, endMs: 2000 }],
    }])
    expect(meetingProjection.wire.view(state)).toEqual({ active: { meetingId: id, provider: 'xai', startedAt: 5000 }, meetingCount: 1, segmentCount: 2 })
    const stopped = meetingProjection.apply(state, event('meeting/stop', { meetingId: id, reason: 'user', segments: 2 }, 9000))
    expect(stopped.meetings[0]).toMatchObject({ stoppedAt: 9000, stopReason: 'user' })
    expect(meetingProjection.wire.view(stopped).active).toBeNull()
    expect(meetingProjection.apply(stopped, event('meeting/stop', { meetingId: 'nope' as MeetingId, reason: 'user', segments: 0 }))).toBe(stopped)
    expect(meetingProjection.stateSchema.parse(stopped)).toEqual(stopped)
    expect(meetingProjection.wire.viewSchema.parse(meetingProjection.wire.view(stopped))).toEqual(meetingProjection.wire.view(stopped))
    const noLanguage = fold([event('meeting/start', { meetingId: id, provider: 'xai', providerLabel: 'xAI', sources: { mic: true, others: false } })])
    expect('language' in (noLanguage.meetings[0] ?? {})).toBe(false)
  })

  it('renders the transcript in offset order with clock offsets and trims older lines to the budget', () => {
    expect(renderTranscript({ meetings: [] }, 100)).toBe('')
    expect(renderTranscript({ meetings: [{ meetingId: id, provider: 'p', providerLabel: 'P', startedAt: 0, segments: [] }] }, 100)).toBe('')
    const state: MeetingProjectionState = { meetings: [{
      meetingId: id, provider: 'p', providerLabel: 'P', startedAt: 0,
      segments: [{ speaker: 'S1', text: 'two', startMs: 3_661_000, endMs: 3_662_000 }, { speaker: 'me', text: 'one', startMs: 0, endMs: 1 }],
    }] }
    const full = renderTranscript(state, 10_000)
    expect(full).toContain('## Meeting transcript')
    expect(full).toContain('### Meeting 1 (P, in progress)')
    expect(full).toContain('[0:00:00] me: one\n[1:01:01] S1: two')
    const trimmed = renderTranscript(state, 20)
    expect(trimmed).toContain('[earlier transcript omitted]\n')
    expect(trimmed).not.toContain('me: one')
    expect(renderTranscript(state, 3)).toContain('[earlier transcript omitted]\ntwo')
    expect(renderTranscript({ meetings: [{ ...state.meetings[0]!, stoppedAt: 5 }] }, 10_000)).toContain(', ended)')
    expect(formatOffset(-5)).toBe('0:00:00')
  })
})
