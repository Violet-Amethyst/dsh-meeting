import { meetingEventIdentity } from '../../../support/event-identity.ts'
/** The `meeting` projection: a pure fold of `meeting/*` events and the transcript text it renders for the model. */
import { z as zod } from 'zod'
import type { ProjectionDefinition } from '@deepseek-ai/dsh-session-projection'
import type { MeetingProjection, MeetingProjectionState, MeetingRecord } from './types.ts'

const segmentSchema = zod.object({
  speaker: zod.string(), text: zod.string(), startMs: zod.number(), endMs: zod.number(),
})
const recordSchema = zod.object({
  meetingId: zod.string(),
  provider: zod.string(),
  providerLabel: zod.string(),
  language: zod.string().optional(),
  startedAt: zod.number(),
  sources: zod.object({ mic: zod.boolean(), others: zod.boolean() }).optional(),
  stoppedAt: zod.number().optional(),
  stopReason: zod.enum(['user', 'error', 'session-closed']).optional(),
  refinedUntilMs: zod.number().optional(),
  refinedBy: zod.string().optional(),
  summary: zod.discriminatedUnion('status', [
    zod.object({ status: zod.literal('pending') }),
    zod.object({ status: zod.literal('complete'), text: zod.string() }),
    zod.object({ status: zod.literal('failed'), error: zod.string(), interrupted: zod.literal(true).optional() }),
  ]).optional(),
  segments: zod.array(segmentSchema),
})

/** Persisted fold state. */
export const meetingStateSchema = zod.object({ meetings: zod.array(recordSchema) }) as unknown as zod.ZodType<MeetingProjectionState>

/** Wire view. */
export const meetingViewSchema = zod.object({
  active: zod.object({ meetingId: zod.string(), provider: zod.string(), startedAt: zod.number() }).nullable(),
  meetingCount: zod.number(),
  segmentCount: zod.number(),
}) as unknown as zod.ZodType<MeetingProjection>

const EMPTY: MeetingProjectionState = { meetings: [] }

/**
 * Compute the client view.
 * @param state - current fold state.
 * @returns active meeting and counts.
 */
export function meetingView(state: MeetingProjectionState): MeetingProjection {
  const last = state.meetings.at(-1)
  return {
    active: last !== undefined && last.stoppedAt === undefined
      ? { meetingId: last.meetingId, provider: last.provider, startedAt: last.startedAt }
      : null,
    meetingCount: state.meetings.length,
    segmentCount: state.meetings.reduce((sum, meeting) => sum + meeting.segments.length, 0),
  }
}

/** The `meeting` projection unit. */
export const meetingProjection: Omit<ProjectionDefinition<'meeting', MeetingProjectionState>, 'wire'> & {
  wire: NonNullable<ProjectionDefinition<'meeting', MeetingProjectionState>['wire']>
} = {
  key: 'meeting',
  stateVersion: 4,
  stateSchema: meetingStateSchema,
  init: () => EMPTY,
  apply: (state, incoming) => {
    const event = meetingEventIdentity(incoming)
    switch (event.type) {
      case 'meeting/start': {
        const record: MeetingRecord = {
          meetingId: event.data.meetingId,
          provider: event.data.provider,
          providerLabel: event.data.providerLabel,
          ...event.data.language === undefined ? {} : { language: event.data.language },
          startedAt: event.time,
          sources: event.data.sources,
          segments: [],
        }
        return { meetings: [...state.meetings, record] }
      }
      case 'meeting/segment':
        return update(state, event.data.meetingId, meeting => meeting.refinedUntilMs !== undefined && event.data.startMs < meeting.refinedUntilMs ? meeting : ({
          ...meeting,
          segments: [...meeting.segments, {
            speaker: event.data.speaker, text: event.data.text, startMs: event.data.startMs, endMs: event.data.endMs,
          }],
        }))
      case 'meeting/refined': {
        const range = event.data.range
        return update(state, event.data.meetingId, (meeting) => {
          if (range === undefined) {
            const { refinedUntilMs: _live, ...whole } = meeting
            return { ...whole, refinedBy: event.data.providerLabel, segments: event.data.segments.map(segment => ({ ...segment })) }
          }
          const kept = meeting.segments.filter(segment => segment.startMs < range.fromMs || segment.startMs >= range.toMs)
          return {
            ...meeting,
            refinedBy: event.data.providerLabel,
            refinedUntilMs: Math.max(meeting.refinedUntilMs ?? 0, range.toMs),
            segments: [...kept, ...event.data.segments.map(segment => ({ ...segment }))].sort((left, right) => left.startMs - right.startMs),
          }
        })
      }
      case 'meeting/corrected': {
        const range = event.data.range
        return update(state, event.data.meetingId, meeting => ({
          ...meeting,
          segments: [
            ...meeting.segments.filter(segment => segment.startMs < range.fromMs || segment.startMs >= range.toMs),
            ...event.data.segments.map(segment => ({ ...segment })),
          ].sort((left, right) => left.startMs - right.startMs),
        }))
      }
      case 'meeting/stop':
        return update(state, event.data.meetingId, meeting => ({ ...meeting, stoppedAt: event.time, stopReason: event.data.reason }))
      case 'meeting/summary':
        return update(state, event.data.meetingId, meeting => ({ ...meeting, summary: event.data.summary }))
      case 'meeting/deleted':
        return { meetings: state.meetings.filter(meeting => meeting.meetingId !== event.data.meetingId) }
      default:
        return state
    }
  },
  // Every meeting event changes the summary, so a fresh view per state costs nothing extra.
  wire: { viewSchema: meetingViewSchema, view: meetingView },
}

function update(
  state: MeetingProjectionState,
  meetingId: string,
  change: (meeting: MeetingRecord) => MeetingRecord,
): MeetingProjectionState {
  const index = state.meetings.findIndex(meeting => meeting.meetingId === meetingId)
  const meeting = state.meetings[index]
  if (meeting === undefined) return state
  const meetings = [...state.meetings]
  meetings[index] = change(meeting)
  return { meetings }
}

const pad = (value: number): string => String(value).padStart(2, '0')

/**
 * Format a segment offset as `h:mm:ss`.
 * @param ms - milliseconds since the channel began.
 * @returns clock text.
 */
export function formatOffset(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  return `${String(Math.floor(seconds / 3600))}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`
}

/**
 * Render the transcript the model reads, newest meeting last, trimmed from the front to `maxChars`.
 * Meetings are numbered in Session order and each meeting's segments are ordered by their channel offset, so a line the
 * microphone channel logged after a later line of the shared channel still reads in speaking order; ids and wall-clock
 * times stay out of the text so it is stable across replays.
 * @param state - current fold state.
 * @param maxChars - character budget; older lines are dropped first and a marker records the cut.
 * @returns the context text, or an empty string when no segment exists.
 */
export function renderTranscript(state: MeetingProjectionState, maxChars: number): string {
  const lines: string[] = []
  for (const [index, meeting] of state.meetings.entries()) {
    if (meeting.segments.length === 0) continue
    const status = meeting.stoppedAt === undefined ? 'in progress' : 'ended'
    lines.push(`### Meeting ${String(index + 1)} (${meeting.providerLabel}, ${status})`)
    const ordered = [...meeting.segments].sort((left, right) => left.startMs - right.startMs)
    for (const segment of ordered) lines.push(`[${formatOffset(segment.startMs)}] ${segment.speaker}: ${segment.text}`)
  }
  if (lines.length === 0) return ''
  let text = lines.join('\n')
  if (text.length > maxChars) {
    text = text.slice(text.length - maxChars)
    const newline = text.indexOf('\n')
    text = `[earlier transcript omitted]\n${newline === -1 ? text : text.slice(newline + 1)}`
  }
  return `## Meeting transcript\nLive transcript of the meetings recorded in this session. \`me\` is the user; \`S1\`, \`S2\`, … are other participants.\n${text}`
}
