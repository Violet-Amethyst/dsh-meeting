/** Shared turn boundaries for finalized speech in the transcript and the assistant. */

export const DEFAULT_SPEECH_MERGE_GAP_MS = 12_000
const ORDINARY_PAUSE_MS = 8_000

export interface SpeechTurnBoundary {
  readonly source: string
  readonly speaker: string
  readonly startMs: number
  readonly endMs: number
  readonly text: string
}

export interface SpeechTurnBounds {
  readonly mergeGapMs: number
  readonly maxTurnMs: number
  readonly maxTurnChars: number
}

/** Compare the end of a turn with the next segment's position on the same recording clock. */
export function canMergeSpeechTurn(prior: SpeechTurnBoundary, next: SpeechTurnBoundary, bounds: SpeechTurnBounds): boolean {
  if (!prior.speaker || prior.speaker === 'unknown' || prior.speaker !== next.speaker || prior.source !== next.source) return false
  const gap = next.startMs - prior.endMs
  if (next.startMs < prior.startMs || gap > bounds.mergeGapMs
    || Math.max(prior.endMs, next.endMs) - prior.startMs > bounds.maxTurnMs
    || prior.text.length + next.text.length + speechTextSeparator(prior.text, next.text).length > bounds.maxTurnChars) return false
  return gap <= ORDINARY_PAUSE_MS || continuesSentence(prior.text, next.text)
}

/** Longer pauses only bridge an unfinished phrase or an explicit continuation. */
function continuesSentence(prior: string, next: string): boolean {
  const left = prior.trimEnd()
  const right = next.trimStart()
  if (/[,，、:：–—-]$/u.test(left)) return true
  if (/[.!?。！？…]["'”’）)]*$/u.test(left)) return false
  return /^[\p{Ll}\p{Script=Han}]/u.test(right)
    || /^(?:and|or|but|because|which|that)\b/iu.test(right)
}

/** Preserve punctuation and CJK word spacing when contiguous ASR text is displayed. */
export function speechTextSeparator(prior: string, next: string): '' | ' ' {
  const left = prior.trimEnd()
  const right = next.trimStart()
  if (!left || !right || /^[,.;:!?%，。！？；：、）》】」』]/u.test(right) || /[([{（《【「『]$/u.test(left)) return ''
  const cjkEnd = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}，。！？；：、）》】」』]$/u
  const cjkStart = /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u
  return cjkEnd.test(left) && cjkStart.test(right) ? '' : ' '
}

/** Assemble a readable turn while leaving source segments intact. */
export function joinSpeechText(prior: string, next: string): string {
  return prior.trimEnd() + speechTextSeparator(prior, next) + next.trimStart()
}
