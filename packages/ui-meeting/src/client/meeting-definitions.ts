import { meetingEventIdentity } from '../../../../support/event-identity.ts'
/** The meeting Definition: one Context per `meeting/start`, folded through its segments and stop, plus the target builder. */
import type { Context } from '@deepseek-ai/cordis'
import type {
  ConversationNodeDefinition, ConversationViewBuilder, ConversationViewDefinition,
} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { MeetingConversationViewNode, MeetingSnapshot, MeetingTranscript, MeetingTranscriptSegment } from './meeting-contract.ts'

/** Stable empty target used until a Session has assembled a meeting. */
export const EMPTY_MEETING_SNAPSHOT: MeetingSnapshot = { meetings: [] }

/** Definition kind under which meeting Contexts are keyed. */
export const MEETING_DEFINITION_KIND = 'meeting'

/** Correction changes text while retaining each original speaker and time range. */
function segmentCoordinates(segment: Pick<MeetingTranscriptSegment, 'speaker' | 'startMs' | 'endMs'>): string {
  return JSON.stringify([segment.speaker, segment.startMs, segment.endMs])
}

/** Folds one meeting's events into the transcript record its node carries. */
export const meetingDefinition: ConversationNodeDefinition<MeetingTranscript> = {
  kind: MEETING_DEFINITION_KIND,
  target: 'meeting',
  match: (incoming) => {
    const event = meetingEventIdentity(incoming)
    switch (event.type) {
      case 'meeting/start':
        return { id: event.data.meetingId, role: 'start' }
      case 'meeting/segment':
      case 'meeting/stop':
      case 'meeting/refine-start':
      case 'meeting/refined':
      case 'meeting/refine-failed':
      case 'meeting/corrected':
      case 'meeting/correct-failed':
      case 'meeting/summary':
      case 'meeting/deleted':
        return { id: event.data.meetingId, role: 'update' }
      default:
        return null
    }
  },
  start: (_context, match) => {
    const event = meetingEventIdentity(match.event)
    if (event.type !== 'meeting/start') throw new Error(`meeting Definition started on ${event.type}`)
    return {
      meetingId: event.data.meetingId,
      provider: event.data.provider,
      providerLabel: event.data.providerLabel,
      ...event.data.language === undefined ? {} : { language: event.data.language },
      startedAt: event.time,
      segments: [],
    }
  },
  update: (context, match) => {
    const event = meetingEventIdentity(match.event)
    if (event.type === 'meeting/deleted') return { ...context.state, deleted: true, segments: [] }
    if (event.type === 'meeting/summary') return { ...context.state, summary: event.data.summary }
    if (event.type === 'meeting/segment') {
      if (context.state.refinedUntilMs !== undefined && event.data.startMs < context.state.refinedUntilMs) return context.state
      return {
        ...context.state,
        segments: [...context.state.segments, {
          seq: event.seq, source: event.data.source, speaker: event.data.speaker, text: event.data.text,
          startMs: event.data.startMs, endMs: event.data.endMs,
        }],
      }
    }
    if (event.type === 'meeting/stop') {
      return {
        ...context.state,
        stoppedAt: event.time,
        stopReason: event.data.reason,
        ...event.data.error === undefined ? {} : { error: event.data.error },
      }
    }
    if (event.type === 'meeting/refine-start') {
      return { ...context.state, refinement: { state: 'running', providerLabel: event.data.providerLabel } }
    }
    if (event.type === 'meeting/refined') {
      const range = event.data.range
      const refined = event.data.segments.map((segment, index) => ({
        seq: event.seq + index / (event.data.segments.length + 1), source: event.data.source, speaker: segment.speaker,
        text: segment.text, startMs: segment.startMs, endMs: segment.endMs,
      }))
      if (range === undefined) {
        const { refinedUntilMs: _live, ...whole } = context.state
        return { ...whole, refinement: { state: 'done', providerLabel: event.data.providerLabel }, segments: refined }
      }
      return {
        ...context.state,
        refinement: { state: 'done', providerLabel: event.data.providerLabel, upToMs: range.toMs },
        refinedUntilMs: Math.max(context.state.refinedUntilMs ?? 0, range.toMs),
        segments: [...context.state.segments.filter(segment => segment.startMs < range.fromMs || segment.startMs >= range.toMs), ...refined],
      }
    }
    if (event.type === 'meeting/corrected') {
      const range = event.data.range
      const kept: MeetingTranscriptSegment[] = []
      const sources = new Map<string, MeetingTranscriptSegment['source'][]>()
      for (const segment of context.state.segments) {
        if (segment.startMs < range.fromMs || segment.startMs >= range.toMs) {
          kept.push(segment)
          continue
        }
        const key = segmentCoordinates(segment)
        const sameCoordinates = sources.get(key)
        if (sameCoordinates === undefined) sources.set(key, [segment.source])
        else sameCoordinates.push(segment.source)
      }
      const fallbackSource = kept[0]?.source ?? context.state.segments[0]?.source ?? 'mic'
      const corrected = event.data.segments.map((segment, index) => ({
        seq: event.seq + index / (event.data.segments.length + 1),
        source: sources.get(segmentCoordinates(segment))?.shift() ?? fallbackSource, speaker: segment.speaker,
        text: segment.text, startMs: segment.startMs, endMs: segment.endMs,
      }))
      const upToMs = event.data.backfill === true ? context.state.correction?.upToMs : Math.max(context.state.correction?.upToMs ?? 0, range.toMs)
      return {
        ...context.state,
        correction: { state: 'done', ...upToMs === undefined ? {} : { upToMs } },
        segments: [...kept, ...corrected].sort((left, right) => left.startMs - right.startMs),
      }
    }
    if (event.type === 'meeting/correct-failed') {
      const upToMs = context.state.correction?.upToMs
      return { ...context.state, correction: { state: 'failed', error: event.data.error, ...upToMs === undefined ? {} : { upToMs } } }
    }
    if (event.type === 'meeting/refine-failed') {
      return { ...context.state, refinement: { state: 'failed', providerLabel: event.data.providerLabel, error: event.data.error } }
    }
    return context.state
  },
  buildViewNode: (context) => {
    if (context.state === undefined) return null
    return { key: context.key, kind: context.kind, id: context.id, target: 'meeting', data: context.state } satisfies MeetingConversationViewNode
  },
}

/** Keeps every meeting node by start time; a changed node replaces its earlier value. */
export class MeetingSnapshotBuilder implements ConversationViewBuilder<MeetingConversationViewNode, MeetingSnapshot> {
  readonly empty = EMPTY_MEETING_SNAPSHOT
  private readonly nodes = new Map<string, MeetingTranscript>()

  /** @param input - complete node set. @returns the rebuilt snapshot. */
  replace(input: { readonly nodes: readonly MeetingConversationViewNode[] }): MeetingSnapshot {
    this.nodes.clear()
    for (const node of input.nodes) this.nodes.set(node.key, node.data)
    return this.snapshot()
  }

  /** @param input - changed nodes. @returns the updated snapshot. */
  apply(input: { readonly upserts: readonly MeetingConversationViewNode[] }): MeetingSnapshot {
    for (const node of input.upserts) this.nodes.set(node.key, node.data)
    return this.snapshot()
  }

  private snapshot(): MeetingSnapshot {
    return { meetings: [...this.nodes.values()].filter(meeting => !meeting.deleted).sort((left, right) => left.startedAt - right.startedAt) }
  }
}

/** Meeting target factory. */
export const meetingViewDefinition: ConversationViewDefinition<MeetingConversationViewNode, MeetingSnapshot> = {
  target: 'meeting',
  create: () => new MeetingSnapshotBuilder(),
  isActive: snapshot => snapshot.meetings.length > 0,
}

/**
 * Register the meeting Definition and its target builder for the plugin's lifetime.
 * @param ctx - plugin context carrying `uiConversation`.
 */
export function registerMeetingConversation(ctx: Context): void {
  ctx.uiConversation.events.register(meetingDefinition)
  ctx.uiConversation.views.register(meetingViewDefinition)
}
