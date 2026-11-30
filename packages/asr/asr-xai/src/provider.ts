/**
 * xAI speech-to-text WebSocket protocol: configuration in the URL query, a
 * bearer key, binary PCM in, `transcript.*` events out with seconds-based
 * timings.
 */
import { openAsBlob } from 'node:fs'
import { distinctKeyterms,
  openAsrWebSocket, segmentsBySpeaker, segmentsByPause, vendorHttpError,
  type AsrFileRequest, type AsrOpenRequest, type AsrProvider, type AsrProviderBalance, type AsrProviderId, type AsrSegment, type AsrStream,
  type AsrWireEvent, type AsrWireProtocol, type AsrWord,
} from '@deepseek-ai/dsh-asr'

/** Resolved connection facts for one provider instance. */
export interface XaiProviderOptions {
  readonly id: AsrProviderId
  /** Environment-variable name of the API key, reported to pickers. */
  readonly credentialRef: string
  readonly endpoint: string
  readonly model: string
  /** Silence in milliseconds before an utterance is final (`endpointing`). */
  readonly endpointingMs: number
  readonly connectTimeoutMs: number
  readonly endTimeoutMs: number
  /** REST endpoint for whole-file transcription (`transcribeFile`). */
  readonly batchEndpoint: string
  /** Milliseconds one whole-file request may take, upload and processing included. */
  readonly batchTimeoutMs: number
  /** HTTP client; tests supply a stub. */
  readonly fetch?: typeof fetch
  /** Resolve the key at each open; nothing is cached. */
  readonly resolveApiKey: () => Promise<string>
  /** Resolve xAI's separate Management API key; absent when this deployment has not configured the balance capability. */
  readonly resolveManagementKey?: () => Promise<string>
  /** xAI team id the Management API's balance endpoint is scoped to; absent alongside `resolveManagementKey`. */
  readonly teamId?: string
  /** Management API base; overridable for tests. */
  readonly managementEndpoint?: string
}

/**
 * xAI Management API's prepaid-balance response: a ledger of purchases and spend, USD cents as
 * strings. `total.val` is negative while unspent prepaid credit remains — `PURCHASE`/`AUTO_PURCHASE`
 * topups record negative amounts and `SPEND` records positive ones, so `total` is the net of the
 * two — and crosses zero into positive once spend exceeds purchases (verified against a live
 * account: a single successful $5 purchase and no spend yielded `total.val === '-500'`).
 * @see https://docs.x.ai/developers/rest-api-reference/management/billing.md
 */
interface PrepaidBalanceResponse {
  readonly total?: { readonly val?: string }
}

/** `transcript.partial` fields this provider reads; times are seconds. */
interface TranscriptEvent {
  readonly text?: string
  readonly is_final?: boolean
  readonly speech_final?: boolean
  readonly start?: number
  readonly duration?: number
  readonly words?: readonly { readonly text: string; readonly start: number; readonly end: number; readonly speaker?: number | string }[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

const toMs = (seconds: number | undefined): number => Math.round((seconds ?? 0) * 1000)

/**
 * Decode one xAI text frame.
 * @param message - parsed JSON frame.
 * @returns readiness for `transcript.created`, segments for `transcript.partial`, a finish for `transcript.done`.
 */
export function decodeXai(message: unknown): AsrWireEvent[] {
  if (!isRecord(message)) return []
  switch (message['type']) {
    case 'transcript.created':
      return [{ kind: 'ready' }]
    case 'transcript.partial':
      return transcriptSegments(message as TranscriptEvent).map(segment => ({ kind: 'segment', segment }))
    case 'transcript.done':
      return [{ kind: 'finished' }]
    case 'error':
      return [{ kind: 'error', message: typeof message['message'] === 'string' ? message['message'] : 'xAI reported an error' }]
    default:
      return []
  }
}

function transcriptSegments(event: TranscriptEvent): AsrSegment[] {
  const text = (event.text ?? '').trim()
  if (text.length === 0) return []
  // Utterance-final events carry the complete stitched utterance; chunk-final
  // events (`is_final` without `speech_final`) are still partial for the consumer.
  const final = event.speech_final === true
  const words: AsrWord[] = (event.words ?? []).map(word => ({
    text: word.text, startMs: toMs(word.start), endMs: toMs(word.end),
    ...word.speaker === undefined ? {} : { speaker: String(word.speaker) },
  }))
  const speakers = new Set(words.map(word => word.speaker))
  if (final && speakers.size > 1) return segmentsBySpeaker(words, true)
  const speaker = words[0]?.speaker
  const startMs = toMs(event.start)
  return [{
    text,
    ...speaker === undefined ? {} : { speaker },
    startMs,
    endMs: event.duration === undefined ? (words.at(-1)?.endMs ?? startMs) : startMs + toMs(event.duration),
    final,
  }]
}

/** `/v1/stt` batch response fields this provider reads; times are seconds. */
interface BatchResponse {
  readonly text?: string
  readonly duration?: number
  readonly words?: TranscriptEvent['words']
}

/**
 * Turn one batch response into final segments.
 * @param body - parsed `/v1/stt` JSON.
 * @returns segments broken on speaker changes and pauses; a response without word timings becomes one segment spanning the audio.
 */
export function decodeXaiBatch(body: BatchResponse): AsrSegment[] {
  const words: AsrWord[] = (body.words ?? []).map(word => ({
    text: word.text, startMs: toMs(word.start), endMs: toMs(word.end),
    ...word.speaker === undefined ? {} : { speaker: String(word.speaker) },
  }))
  if (words.length > 0) return segmentsByPause(words)
  const text = (body.text ?? '').trim()
  return text.length === 0 ? [] : [{ text, startMs: 0, endMs: toMs(body.duration), final: true }]
}

/** xAI's documented cap on `keyterm` values per request. */
const MAX_KEYTERMS = 100

// https://docs.x.ai/developers/model-capabilities/audio/speech-to-text#supported-languages
const GROK_TRANSCRIBE_LANGUAGES = 'auto ar bs bg yue ca zh hr cs da nl en fil fi fr de el hi hu id it ja ko mk ms nb fa pl pt ro ru sk es sv th tr uk ur vi'.split(' ')

/** Streams to xAI's `/v1/stt` WebSocket. */
export class XaiProvider implements AsrProvider {
  readonly id: AsrProviderId
  readonly label = 'xAI Grok Voice Transcribe'
  readonly fileLabel = 'xAI Grok Speech-to-Text'
  readonly credentialRef: string
  readonly languages: readonly string[]
  readonly fileLanguages: readonly string[]

  /** @param options - endpoint, model, bounds, and key resolution. */
  constructor(private readonly options: XaiProviderOptions) {
    this.id = options.id
    this.credentialRef = options.credentialRef
    this.languages = options.model === 'grok-voice-transcribe-2.0' ? GROK_TRANSCRIBE_LANGUAGES : []
    this.fileLanguages = this.languages
  }

  /**
   * Open one stream; the vendor's `transcript.created` frame marks readiness.
   * @param request - language, diarization, and cancellation.
   * @returns the connected stream.
   */
  async open(request: AsrOpenRequest): Promise<AsrStream> {
    const apiKey = await this.options.resolveApiKey()
    const url = new URL(this.options.endpoint)
    url.searchParams.set('model', this.options.model)
    url.searchParams.set('encoding', 'pcm')
    url.searchParams.set('sample_rate', '16000')
    url.searchParams.set('interim_results', 'true')
    url.searchParams.set('endpointing', String(this.options.endpointingMs))
    url.searchParams.set('diarize', request.diarize ? 'true' : 'false')
    if (request.language !== undefined) url.searchParams.set('language', request.language)
    for (const term of distinctKeyterms(request.vocabulary, MAX_KEYTERMS)) url.searchParams.append('keyterm', term)
    const protocol: AsrWireProtocol = {
      readyOnOpen: false,
      farewell: JSON.stringify({ type: 'audio.done' }),
      decode: decodeXai,
    }
    return openAsrWebSocket({
      url: url.href,
      headers: { Authorization: `Bearer ${apiKey}` },
      protocol,
      connectTimeoutMs: this.options.connectTimeoutMs,
      endTimeoutMs: this.options.endTimeoutMs,
      signal: request.signal,
    })
  }

  /**
   * Transcribe a finished recording with one `POST /v1/stt` request.
   * @param request - WAV path, language, diarization, and cancellation.
   * @returns final segments in time order.
   * @throws when the key is missing, the request fails, or the vendor answers with a non-2xx status.
   */
  async transcribeFile(request: AsrFileRequest): Promise<AsrSegment[]> {
    const apiKey = await this.options.resolveApiKey()
    const form = new FormData()
    form.set('model', this.options.model)
    form.set('diarize', request.diarize ? 'true' : 'false')
    if (request.language !== undefined) {
      form.set('language', request.language)
      // Written-form numbers require a language hint; without one the vendor rejects `format`.
      form.set('format', 'true')
    }
    for (const term of distinctKeyterms(request.vocabulary, MAX_KEYTERMS)) form.append('keyterm', term)
    // xAI ignores fields placed after the file.
    form.set('file', await openAsBlob(request.path, { type: 'audio/wav' }), 'meeting.wav')
    const response = await (this.options.fetch ?? fetch)(this.options.batchEndpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(this.options.batchTimeoutMs)]),
    })
    if (!response.ok) throw await vendorHttpError('xAI', response)
    return decodeXaiBatch(await response.json() as BatchResponse)
  }

  /**
   * Report this deployment's prepaid balance via xAI's Management API.
   * @returns the balance, or `null` when `resolveManagementKey`/`teamId` were not configured.
   * @throws when the management key resolves but the lookup itself fails (network or non-2xx response).
   */
  async getBalance(): Promise<AsrProviderBalance | null> {
    const { resolveManagementKey, teamId } = this.options
    if (resolveManagementKey === undefined || teamId === undefined) return null
    const managementKey = await resolveManagementKey()
    const base = this.options.managementEndpoint ?? 'https://management-api.x.ai'
    const url = `${base}/v1/billing/teams/${encodeURIComponent(teamId)}/prepaid/balance`
    const response = await fetch(url, { headers: { Authorization: `Bearer ${managementKey}` } })
    if (!response.ok) throw new Error(`xAI Management API returned ${String(response.status)} for the prepaid balance`)
    const body = await response.json() as PrepaidBalanceResponse
    const cents = Number(body.total?.val ?? '0')
    return { amount: cents === 0 ? 0 : -cents / 100, currency: 'usd' }
  }
}
