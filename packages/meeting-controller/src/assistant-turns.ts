/** Incremental finalized speech assembly. Partials never enter the assistant's question pipeline. */
import type { MeetingId, MeetingSource } from './types.ts'
import { canMergeSpeechTurn, joinSpeechText } from './speech-turns.ts'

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
  private segments: readonly AssistantSegment[] = []
  private recent: readonly AssistantTurn[] = []

  constructor(private readonly policy: TurnPolicy) {}

  /**
   * Read bounded turn context without changing the source cursor.
   * @returns current immutable recent-turn references.
   */
  snapshot(): readonly AssistantTurn[] { return this.recent }

  /** Discard speech from the prior recording while keeping the Session's delivery cursor. */
  reset(): void {
    this.segments = []
    this.recent = []
  }

  /**
   * Group adjacent same-speaker facts within configured bounds.
   * @param segment - committed ASR segment.
   * @returns the changed turn, or nothing for a duplicate or empty event.
   */
  accept(segment: AssistantSegment): AssistantTurn | undefined {
    if (segment.seq <= this.sequence) return undefined
    this.sequence = segment.seq
    if (!segment.text.trim()) return undefined
    // Separate audio sources can finalize in a different order from the conversation.
    const segments = [...this.segments, segment].sort((left, right) => left.startMs - right.startMs || left.seq - right.seq)
    const turns: AssistantTurn[] = []
    for (const part of segments) {
      const prior = turns.at(-1)
      if (prior?.meetingId === part.meetingId && canMergeSpeechTurn(prior, part, this.policy)) {
        turns[turns.length - 1] = {
          ...prior, text: joinSpeechText(prior.text, part.text), endMs: Math.max(prior.endMs, part.endMs),
          sourceSegmentIds: [...prior.sourceSegmentIds, part.seq], revision: prior.revision + 1,
        }
      } else {
        turns.push(newTurn(part))
      }
    }
    this.recent = turns.slice(-this.policy.recentTurns)
    const kept = new Set(this.recent.flatMap(turn => turn.sourceSegmentIds))
    this.segments = segments.filter(part => kept.has(part.seq))
    return this.recent.find(turn => turn.sourceSegmentIds.includes(segment.seq))
  }
}

function newTurn(segment: AssistantSegment): AssistantTurn {
  const identity = segment.speaker === 'me' ? 'me' : segment.speaker && segment.speaker !== 'unknown' ? 'other' : 'unknown'
  return {
    id: `${segment.meetingId}:${segment.seq}`, meetingId: segment.meetingId, speaker: segment.speaker,
    identity, source: segment.source, text: segment.text, startMs: segment.startMs, endMs: segment.endMs,
    sourceSegmentIds: [segment.seq], revision: 1,
  }
}
