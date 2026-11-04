/**
 * The meeting vocabulary: names and domain terms that speech recognition tends to mishear, learned across meetings
 * and confirmed by the user. Confirmed terms are favoured by the speech provider and guide transcript correction;
 * candidates only guide correction until they recur or the user confirms them.
 * @module @deepseek-ai/dsh-api-meeting-controller/src/vocabulary
 */

import { z } from 'zod'
import { defineDomain, domainTable } from '@deepseek-ai/dsh-storage-domain'

/** Whether a term is trusted enough to bias recognition. */
export type VocabularyStatus = 'candidate' | 'confirmed'

/** Durable form of one vocabulary term. */
export const vocabularyTermRecord = z.object({
  /** Canonical spelling. */
  term: z.string().min(1).max(80),
  /** Misrecognitions seen for this term, used to correct transcripts. */
  heardAs: z.array(z.string().min(1).max(80)).max(20),
  status: z.enum(['candidate', 'confirmed']),
  /** `user` terms were added or confirmed in the panel; `auto` terms were learned from transcripts. */
  source: z.enum(['auto', 'user']),
  /** Meetings the term was learned in, newest last. */
  meetings: z.array(z.string()).max(20),
  /** The correcting model's confidence in the canonical spelling when it learned the term. */
  certainty: z.enum(['high', 'medium', 'low']).optional(),
  /** ISO-8601 time of the last change. */
  updatedAt: z.string(),
})

/** One stored vocabulary term. */
export type VocabularyTermRecord = z.infer<typeof vocabularyTermRecord>

/** The vocabulary domain: one `terms` table keyed by {@link vocabularyKey}. */
export const meetingVocabularyDomainSpec = defineDomain({
  name: 'meeting_vocabulary',
  version: 1,
  tables: { terms: domainTable<string, VocabularyTermRecord>(vocabularyTermRecord) },
})

/** A term proposed by transcript correction. */
export interface LearnedTerm {
  readonly term: string
  readonly heardAs?: readonly string[]
  readonly certainty?: 'high' | 'medium' | 'low'
}

/** Rules that decide when a learned term becomes confirmed. */
export interface VocabularyPolicy {
  /** Distinct meetings after which an automatically learned term is confirmed. */
  readonly confirmAfterMeetings: number
  /** Whether a term the model is highly certain of is confirmed at once. */
  readonly confirmHighCertainty: boolean
}

/**
 * Normalize a term into its table key.
 * @param term - any spelling.
 * @returns the case-folded, whitespace-collapsed key.
 */
export function vocabularyKey(term: string): string {
  return term.trim().replace(/\s+/gu, ' ').toLowerCase()
}

const cleanTerm = (value: string): string => value.trim().replace(/\s+/gu, ' ')

/**
 * Merge terms learned in one meeting into the stored vocabulary.
 * @param existing - current record for a key, if any.
 * @param learned - terms proposed by correction, in output order.
 * @param meetingId - the meeting they were learned in.
 * @param policy - confirmation rules.
 * @param now - ISO-8601 time for `updatedAt`.
 * @returns records to write, keyed; unchanged terms are omitted.
 */
export function mergeLearnedTerms(
  existing: (key: string) => VocabularyTermRecord | undefined,
  learned: readonly LearnedTerm[],
  meetingId: string,
  policy: VocabularyPolicy,
  now: string,
): Map<string, VocabularyTermRecord> {
  const writes = new Map<string, VocabularyTermRecord>()
  for (const proposal of learned) {
    const term = cleanTerm(proposal.term)
    if (term === '' || term.length > 80) continue
    const key = vocabularyKey(term)
    const previous = writes.get(key) ?? existing(key)
    const heardAs = new Map((previous?.heardAs ?? []).map(alias => [alias.toLowerCase(), alias]))
    for (const alias of proposal.heardAs ?? []) {
      const clean = cleanTerm(alias)
      if (clean !== '' && clean.length <= 80 && clean.toLowerCase() !== key) heardAs.set(clean.toLowerCase(), clean)
    }
    const meetings = previous?.meetings.includes(meetingId) === true ? previous.meetings : [...previous?.meetings ?? [], meetingId].slice(-20)
    const certainty = proposal.certainty ?? previous?.certainty
    const confirmed = previous?.status === 'confirmed'
      || meetings.length >= policy.confirmAfterMeetings
      || (policy.confirmHighCertainty && certainty === 'high')
    const next: VocabularyTermRecord = {
      // A user-entered spelling is authoritative; an automatic one may be refined by a later, surer proposal.
      term: previous?.source === 'user' ? previous.term : term,
      heardAs: [...heardAs.values()].slice(-20),
      status: confirmed ? 'confirmed' : 'candidate',
      source: previous?.source ?? 'auto',
      meetings,
      ...certainty === undefined ? {} : { certainty },
      updatedAt: now,
    }
    if (previous !== undefined && JSON.stringify({ ...previous, updatedAt: '' }) === JSON.stringify({ ...next, updatedAt: '' })) continue
    writes.set(key, next)
  }
  return writes
}

/**
 * Pick the confirmed terms a speech provider should favour, most trusted first.
 * @param records - every stored term.
 * @param limit - most terms to return.
 * @returns canonical spellings in priority order.
 */
export function favouredVocabulary(records: Iterable<VocabularyTermRecord>, limit: number): string[] {
  return [...records]
    .filter(record => record.status === 'confirmed')
    .sort((left, right) => Number(right.source === 'user') - Number(left.source === 'user')
      || right.meetings.length - left.meetings.length
      || right.updatedAt.localeCompare(left.updatedAt))
    .slice(0, limit)
    .map(record => record.term)
}

/** One known misrecognition and the spelling that replaces it. */
export interface VocabularyAlias {
  readonly alias: string
  readonly term: string
}

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')

/**
 * Replace whole-word occurrences of known misrecognitions in one line.
 * @param text - transcript text.
 * @param aliases - misrecognitions and their replacements, longest first so multi-word aliases win over their parts.
 * @returns the corrected text; identical when nothing matched.
 */
export function applyAliases(text: string, aliases: readonly VocabularyAlias[]): string {
  let result = text
  for (const { alias, term } of aliases) {
    result = result.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(alias)}(?![\\p{L}\\p{N}])`, 'giu'), term)
  }
  return result
}
