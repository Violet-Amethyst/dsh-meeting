/** Incremental finalized speech assembly. Partials never enter the assistant's question pipeline. */
import type { MeetingId, MeetingSource } from './types.ts'

/** One immutable ASR fact, addressed by its durable Session sequence. */
export interface AssistantSegment {
  readonly seq: number
  readonly meetingId: MeetingId
  readonly source: MeetingSource
  readonly speaker: string
  readonly text: string
  readonly startMs: number
  readonly endMs: number
}

/** A revisable grouping of finalized facts, not a second transcript. */
export interface AssistantTurn {
  readonly id: `${MeetingId}:${number}`
  readonly meetingId: MeetingId
  readonly speaker: string
  readonly identity: 'me' | 'other' | 'unknown'
  readonly source: MeetingSource
  readonly startMs: number
  readonly endMs: number
  readonly text: string
  readonly sourceSegmentIds: readonly number[]
  readonly revision: number
}

/** Deployment-owned bounds for grouping and recent question context. */
export interface TurnPolicy {
  /** Maximum gap between adjacent same-speaker final segments to merge. */
  readonly mergeGapMs: number
  /** Maximum merged turn duration; longer speech begins another turn. */
  readonly maxTurnMs: number
  /** Maximum merged turn text length; source segments remain unchanged. */
  readonly maxTurnChars: number
  /** Maximum recent assembled turns supplied to question and answer requests. */
  readonly recentTurns: number
}

/** Append-only input cursor and bounded recent turns; callers retain original events separately. */
export class AssistantTurnAssembler {
  private sequence = -1
  private recent: readonly AssistantTurn[] = []

  constructor(private readonly policy: TurnPolicy) {}

  /**
   * Read bounded turn context without changing the source cursor.
   * @returns current immutable recent-turn references.
   */
  snapshot(): readonly AssistantTurn[] { return this.recent }

  /**
   * Group adjacent same-speaker facts within configured bounds.
   * @param segment - committed ASR segment.
   * @returns the changed turn, or nothing for a duplicate or empty event.
   */
  accept(segment: AssistantSegment): AssistantTurn | undefined {
    if (segment.seq <= this.sequence) return undefined
    this.sequence = segment.seq
    if (!segment.text.trim()) return undefined
    const prior = this.recent.at(-1)
    const identity = segment.speaker === 'me' ? 'me' : segment.speaker && segment.speaker !== 'unknown' ? 'other' : 'unknown'
    const merge = prior !== undefined && prior.meetingId === segment.meetingId
      && prior.source === segment.source && prior.speaker === segment.speaker
      && segment.startMs >= prior.startMs && segment.startMs - prior.endMs <= this.policy.mergeGapMs
      && segment.endMs - prior.startMs <= this.policy.maxTurnMs
      && prior.text.length + segment.text.length + 1 <= this.policy.maxTurnChars
    const turn: AssistantTurn = merge ? {
      ...prior, text: `${prior.text} ${segment.text}`, endMs: Math.max(prior.endMs, segment.endMs),
      sourceSegmentIds: [...prior.sourceSegmentIds, segment.seq], revision: prior.revision + 1,
    } : {
      id: `${segment.meetingId}:${segment.seq}`, meetingId: segment.meetingId, speaker: segment.speaker,
      identity, source: segment.source, text: segment.text, startMs: segment.startMs, endMs: segment.endMs,
      sourceSegmentIds: [segment.seq], revision: 1,
    }
    this.recent = [...(merge ? this.recent.slice(0, -1) : this.recent), turn].slice(-this.policy.recentTurns)
    return turn
  }
}
