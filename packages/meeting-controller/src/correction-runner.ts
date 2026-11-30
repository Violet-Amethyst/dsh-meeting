/**
 * Runs transcript correction passes for one Session's meetings and owns the durable vocabulary they learn from.
 * Every request is logged as `meeting/correct-request` before dispatch; its outcome is `meeting/corrected` or
 * `meeting/correct-failed`.
 * @module @deepseek-ai/dsh-api-meeting-controller/src/correction-runner
 */

import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { createUserMessage, ReasoningEffortId } from '@deepseek-ai/dsh-llm'
import type { Domain, KvTable } from '@deepseek-ai/dsh-storage-domain'
import { CORRECTION_SYSTEM, correctionPrompt, parseCorrection, type CorrectionSegment } from './correction.ts'
import {
  applyAliases, favouredVocabulary, meetingVocabularyDomainSpec, mergeLearnedTerms, vocabularyKey,
  type LearnedTerm, type VocabularyAlias, type VocabularyPolicy, type VocabularyTermRecord,
} from './vocabulary.ts'
import type { MeetingId } from './types.ts'

/** Deployment choices for correction; all fields come from the controller's validated `Config`. */
export interface CorrectionPolicy extends VocabularyPolicy {
  /** Whether meetings are corrected at all. */
  readonly enabled: boolean
  /** Milliseconds between live passes while a meeting records. */
  readonly intervalMs: number
  /** Shortest stretch worth a live pass. */
  readonly minSpanMs: number
  /** Longest stretch one request covers; longer stretches are split. */
  readonly maxSpanMs: number
  /** LLM provider id; must be configured in the deployment's model catalog. */
  readonly provider: string
  /** Model id; a fast, inexpensive model is intended. */
  readonly model: string
  /** Reasoning effort sent with each request (`off`, `low`, `high`, `max`). */
  readonly reasoningEffort: string
  /** Output-token budget per request, reasoning included. */
  readonly maxOutputTokens: number
  /** Deadline per request. */
  readonly timeoutMs: number
  /** Most favoured terms sent to a speech provider. */
  readonly maxFavouredTerms: number
  /** Most stored terms shown to the correcting model. */
  readonly maxPromptTerms: number
}

/** Per-meeting correction progress, carried from one pass to the next. */
export interface CorrectionState {
  /** Short description of the meeting so far. */
  memo: string
  /** Timeline position up to which passes have corrected the transcript. */
  correctedUntilMs: number
  /** Misrecognitions of name-like terms learned with high certainty in this meeting; replaced mechanically in earlier lines. */
  readonly aliases: Map<string, VocabularyAlias>
  /** The pass running now; passes of one meeting run one at a time. */
  job?: Promise<void>
}

/** A stretch to correct and the independent transcription to compare it with. */
export interface CorrectionStretch {
  readonly fromMs: number
  readonly toMs: number
  /** Independent transcription of the stretch: the live stream while recording, the earlier transcript after a refine. */
  readonly alternative: readonly CorrectionSegment[]
}

/** Start an empty correction state. @returns the state of a meeting nothing has corrected yet. */
export function newCorrectionState(): CorrectionState {
  return { memo: '', correctedUntilMs: 0, aliases: new Map() }
}

/**
 * Whether a term looks like a name, product or acronym rather than an everyday word: it has a capital letter or a
 * digit, or it is a phrase. This limits automatic recognition hints and mechanical replacements.
 * @param term - canonical spelling.
 * @returns `true` for name-like terms.
 */
export function isNameLike(term: string): boolean {
  return /[\p{Lu}\p{N}]/u.test(term) || term.trim().includes(' ')
}

/** The durable vocabulary, opened on first use and shared by every Session of the controller. */
export class VocabularyStore {
  private opening: Promise<Domain<typeof meetingVocabularyDomainSpec>> | undefined
  private writes: Promise<void> = Promise.resolve()

  /** @param ctx - Host context carrying `storageDomain`. @param policy - confirmation rules. */
  constructor(private readonly ctx: Context, private readonly policy: VocabularyPolicy) {}

  private domain(): Promise<Domain<typeof meetingVocabularyDomainSpec>> {
    const storageDomain = this.ctx.get('storageDomain')
    if (storageDomain === undefined) return Promise.reject(new Error('Meeting vocabulary needs the storage domain service'))
    this.opening ??= storageDomain.open(meetingVocabularyDomainSpec).catch((error: unknown) => {
      this.opening = undefined
      throw error
    })
    return this.opening
  }

  /** Serialize the read and write together so overlapping meetings retain both sets of evidence. */
  private write<T>(change: (table: KvTable<string, VocabularyTermRecord>) => Promise<T>): Promise<T> {
    const result = this.writes.then(async () => change((await this.domain()).table('terms')))
    this.writes = result.then(() => undefined, () => undefined)
    return result
  }

  /** @returns every stored term, newest change first. */
  async list(): Promise<VocabularyTermRecord[]> {
    const domain = await this.domain()
    return [...domain.table('terms').entries()].map(([, record]) => record).sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
  }

  /** @param limit - most terms. @returns confirmed manual terms and confirmed automatically learned names. */
  async favoured(limit: number): Promise<string[]> {
    return favouredVocabulary((await this.list()).filter(record => record.source === 'user' || isNameLike(record.term)), limit)
  }

  /**
   * Merge terms a correction pass learned.
   * @param terms - proposals in output order.
   * @param meetingId - the meeting they came from.
   * @returns how many records changed.
   */
  async learn(terms: readonly LearnedTerm[], meetingId: string): Promise<number> {
    return this.write(async table => {
      const writes = mergeLearnedTerms(key => table.get(key), terms, meetingId, this.policy, new Date().toISOString())
      for (const [key, record] of writes) await table.put(key, record)
      return writes.size
    })
  }

  /**
   * Add or edit a term from the panel; the user's spelling and status are kept as given.
   * @param term - canonical spelling.
   * @param heardAs - known misrecognitions.
   * @param status - `confirmed` favours it in recognition; `candidate` only guides correction.
   * @returns the stored record.
   */
  async save(term: string, heardAs: readonly string[], status: 'candidate' | 'confirmed'): Promise<VocabularyTermRecord> {
    const clean = term.trim().replace(/\s+/gu, ' ')
    if (clean === '' || clean.length > 80) throw new Error('A vocabulary term needs 1 to 80 characters')
    const key = vocabularyKey(clean)
    return this.write(async table => {
      const previous = table.get(key)
      const record: VocabularyTermRecord = {
        term: clean,
        heardAs: [...new Set(heardAs.map(alias => alias.trim()).filter(alias => alias !== '' && alias.length <= 80 && vocabularyKey(alias) !== key))].slice(0, 20),
        status, source: 'user', meetings: previous?.meetings ?? [],
        ...previous?.certainty === undefined ? {} : { certainty: previous.certainty },
        updatedAt: new Date().toISOString(),
      }
      await table.put(key, record)
      return record
    })
  }

  /** @param term - any spelling of a stored term. @returns whether a record was removed. */
  async remove(term: string): Promise<boolean> {
    return this.write(table => table.delete(vocabularyKey(term)))
  }

  /** Release the domain handle; the next use reopens it. */
  async close(): Promise<void> {
    await this.writes
    const opening = this.opening
    this.opening = undefined
    if (opening !== undefined) await (await opening).close()
  }
}

/** What a pass reports back to its caller. */
export interface CorrectionOutcome {
  /** Whether the vocabulary changed, so favoured terms may need re-sending to the speech provider. */
  readonly vocabularyChanged: boolean
}

/**
 * Correct one stretch of a meeting and backfill this meeting's learned names into earlier lines.
 * @param ctx - Host context carrying `llm` and `sessionProjections`.
 * @param agent - the Session owner; its log receives every request and outcome.
 * @param meetingId - the meeting to correct.
 * @param stretch - the range and its alternative transcription.
 * @param state - carried memo, progress and aliases; updated in place.
 * @param store - durable vocabulary.
 * @param policy - model, effort and bounds.
 * @param signal - cancels the request; a cancelled pass logs nothing further.
 * @returns whether the vocabulary changed; failures are logged as `meeting/correct-failed` and resolve normally.
 */
export async function correctStretch(
  ctx: Context, agent: Agent, meetingId: MeetingId, stretch: CorrectionStretch,
  state: CorrectionState, store: VocabularyStore, policy: CorrectionPolicy, signal: AbortSignal,
): Promise<CorrectionOutcome> {
  const session = agent.session
  const range = { fromMs: stretch.fromMs, toMs: stretch.toMs }
  const base = { meetingId, provider: policy.provider, model: policy.model }
  const shown = (): readonly CorrectionSegment[] => ctx.sessionProjections.stateOf(session, 'meeting')?.meetings.find(meeting => meeting.meetingId === meetingId)?.segments ?? []
  const lines = shown().filter(segment => segment.startMs >= range.fromMs && segment.startMs < range.toMs).sort((left, right) => left.startMs - right.startMs)
  if (lines.length === 0) { state.correctedUntilMs = Math.max(state.correctedUntilMs, range.toMs); return { vocabularyChanged: false } }
  try {
    const vocabulary = (await store.list().catch(() => [])).slice(0, policy.maxPromptTerms)
    const tail = shown().filter(segment => segment.startMs < range.fromMs).sort((left, right) => left.startMs - right.startMs).slice(-4)
    const input = correctionPrompt({ memo: state.memo, vocabulary, tail, lines, alternative: stretch.alternative })
    const output = await complete(ctx, agent, policy, input, signal, { ...base, range })
    if (signal.aborted) return { vocabularyChanged: false }
    const result = parseCorrection(output.text, output.complete ? lines : lines.slice(0, Math.max(0, countAnswered(output.text) - 1)), state.memo)
    const segments = output.complete ? result.segments : [...result.segments, ...lines.slice(result.segments.length)]
    state.memo = result.memo
    session.append('meeting/corrected', { ...base, range, segments: segments.map(copySegment), changed: result.changed })
    state.correctedUntilMs = Math.max(state.correctedUntilMs, range.toMs)
    for (const term of result.terms) {
      if (term.certainty !== 'high' || !isNameLike(term.term)) continue
      for (const alias of term.heardAs ?? []) if (alias.length >= 4) state.aliases.set(alias.toLowerCase(), { alias, term: term.term })
    }
    backfill(session, base, shown(), range.fromMs, state)
    const changed = await store.learn(result.terms, meetingId).catch(() => 0)
    return { vocabularyChanged: changed > 0 }
  } catch (failure) {
    if (signal.aborted) return { vocabularyChanged: false }
    session.append('meeting/correct-failed', { ...base, range, error: failure instanceof Error ? failure.message : String(failure) })
    return { vocabularyChanged: false }
  }
}

/** Re-apply this meeting's learned aliases to the lines before `untilMs`, logging one replacement when any changed. */
function backfill(
  session: Agent['session'], base: { meetingId: MeetingId; provider: string; model: string },
  segments: readonly CorrectionSegment[], untilMs: number, state: CorrectionState,
): void {
  if (state.aliases.size === 0 || untilMs <= 0) return
  const aliases = [...state.aliases.values()].sort((left, right) => right.alias.length - left.alias.length)
  const earlier = segments.filter(segment => segment.startMs < untilMs).sort((left, right) => left.startMs - right.startMs)
  const replaced = earlier.map(segment => ({ ...segment, text: applyAliases(segment.text, aliases) }))
  const changed = replaced.filter((segment, index) => segment.text !== earlier[index]?.text).length
  if (changed === 0) return
  session.append('meeting/corrected', { ...base, range: { fromMs: 0, toMs: untilMs }, segments: replaced.map(copySegment), changed, backfill: true })
}

const copySegment = (segment: CorrectionSegment): CorrectionSegment =>
  ({ speaker: segment.speaker, text: segment.text, startMs: segment.startMs, endMs: segment.endMs })

const countAnswered = (text: string): number => [...text.matchAll(/^\s*\d+\s*:/gmu)].length

/** Send one logged request and collect its visible text. */
async function complete(
  ctx: Context, agent: Agent, policy: CorrectionPolicy, input: string, signal: AbortSignal,
  logged: { meetingId: MeetingId; provider: string; model: string; range: { fromMs: number; toMs: number } },
): Promise<{ text: string; complete: boolean }> {
  const llm = ctx.get('llm')
  if (llm === undefined) throw new Error('The model service is not available')
  const reasoningEffort = ReasoningEffortId(policy.reasoningEffort)
  const timeout = AbortSignal.timeout(policy.timeoutMs)
  const combined = AbortSignal.any([signal, timeout])
  agent.session.append('meeting/correct-request', { ...logged, reasoningEffort, system: CORRECTION_SYSTEM, input, maxTokens: policy.maxOutputTokens })
  const messages = [createUserMessage({ content: [{ type: 'text', text: input }], source: { kind: 'plugin', plugin: 'meeting-correction' } })]
  let text = ''
  let finished: string | undefined
  for await (const chunk of llm.stream({
    provider: policy.provider, model: policy.model, system: CORRECTION_SYSTEM, messages, maxTokens: policy.maxOutputTokens,
    signal: combined, sessionId: agent.id, reasoningEffort,
  })) {
    if (chunk.type === 'text-delta') text += chunk.text
    if (chunk.type === 'finish') finished = chunk.reason.kind
  }
  combined.throwIfAborted()
  if (text.trim() === '') throw new Error(`The correction model returned no text${finished === undefined ? '' : ` (${finished})`}`)
  return { text, complete: finished === 'stop' }
}

/**
 * Split a stretch into requests of at most `maxSpanMs`.
 * @param fromMs - stretch start.
 * @param toMs - stretch end.
 * @param maxSpanMs - longest request.
 * @returns consecutive sub-ranges covering the stretch.
 */
export function splitStretch(fromMs: number, toMs: number, maxSpanMs: number): { fromMs: number; toMs: number }[] {
  const parts: { fromMs: number; toMs: number }[] = []
  for (let start = fromMs; start < toMs; start += maxSpanMs) parts.push({ fromMs: start, toMs: Math.min(toMs, start + maxSpanMs) })
  return parts
}
