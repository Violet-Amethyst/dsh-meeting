/**
 * Helpers shared by providers that transcribe a finished file over HTTP: grouping vendor words into
 * readable segments and turning a failed response into one error message.
 */
import type { AsrSegment } from './types.ts'
import type { AsrWord } from './ws-stream.ts'

/** Bounds for {@link segmentsByPause}. */
export interface PauseSegmentOptions {
  /** Silence between two words that starts a new segment. */
  readonly gapMs: number
  /** Longest span one segment may cover. */
  readonly maxSpanMs: number
  /** Most characters one segment may hold. */
  readonly maxChars: number
}

/** Defaults tuned for meeting captions: a pause of 1.2 s, at most 30 s and 400 characters per line. */
export const DEFAULT_PAUSE_SEGMENTS: PauseSegmentOptions = { gapMs: 1200, maxSpanMs: 30_000, maxChars: 400 }

/**
 * Group words into final segments that break on a speaker change, a pause, or a size bound.
 * @param words - vendor words in time order.
 * @param joiner - text placed between words; vendors that tokenize with leading spaces pass `''`.
 * @param options - break bounds.
 * @returns one final segment per run; empty input yields none.
 */
export function segmentsByPause(words: readonly AsrWord[], joiner = ' ', options: PauseSegmentOptions = DEFAULT_PAUSE_SEGMENTS): AsrSegment[] {
  const segments: AsrSegment[] = []
  let run: AsrWord[] = []
  let chars = 0
  const flush = (): void => {
    const first = run[0]
    const last = run.at(-1)
    if (first !== undefined && last !== undefined) {
      const text = run.map(word => word.text).join(joiner).trim()
      if (text.length > 0) {
        segments.push({ text, ...first.speaker === undefined ? {} : { speaker: first.speaker }, startMs: first.startMs, endMs: last.endMs, final: true })
      }
    }
    run = []
    chars = 0
  }
  for (const word of words) {
    const first = run[0]
    const last = run.at(-1)
    if (first !== undefined && last !== undefined && (
      first.speaker !== word.speaker
      || word.startMs - last.endMs >= options.gapMs
      || word.endMs - first.startMs > options.maxSpanMs
      || chars + word.text.length > options.maxChars
    )) flush()
    run.push(word)
    chars += word.text.length + 1
  }
  flush()
  return segments
}

/**
 * Describe a non-2xx vendor response without echoing credentials.
 * @param vendor - vendor name for the message.
 * @param response - the failed response.
 * @returns an error carrying the status and the vendor's first 200 body characters.
 */
export async function vendorHttpError(vendor: string, response: Response): Promise<Error> {
  const body = (await response.text().catch(() => '')).replace(/\s+/gu, ' ').slice(0, 200)
  return new Error(`${vendor} responded ${String(response.status)}${body === '' ? '' : `: ${body}`}`)
}
