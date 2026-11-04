/**
 * AssemblyAI streaming v3 protocol: configuration in the URL query, the API key
 * in the `Authorization` header, binary PCM in, `Turn` messages out.
 */
import { openAsBlob } from 'node:fs'
import {
  openAsrWebSocket, segmentsBySpeaker, segmentsByPause, vendorHttpError,
  type AsrFileRequest, type AsrOpenRequest, type AsrProvider, type AsrProviderId, type AsrSegment, type AsrStream, type AsrWireEvent,
  type AsrWireProtocol, type AsrWord,
} from '@deepseek-ai/dsh-asr'

/** Resolved connection facts for one provider instance. */
export interface AssemblyAiProviderOptions {
  readonly id: AsrProviderId
  /** Environment-variable name of the API key, reported to pickers. */
  readonly credentialRef: string
  readonly endpoint: string
  readonly speechModel: string
  /** Latency/accuracy preset sent as `mode`. */
  readonly mode: 'max_accuracy' | 'balanced' | 'min_latency'
  readonly connectTimeoutMs: number
  readonly endTimeoutMs: number
  /** REST base URL for whole-file transcription (`transcribeFile`); the EU deployment uses a different host. */
  readonly batchEndpoint: string
  /** `speech_models` priority list the pre-recorded API requires. */
  readonly batchSpeechModels: readonly string[]
  /** Most `keyterms_prompt` entries one streaming session accepts. */
  readonly maxStreamingKeyterms: number
  /** Most `keyterms_prompt` entries one whole-file request accepts. */
  readonly maxBatchKeyterms: number
  /** Milliseconds between status polls. */
  readonly pollIntervalMs: number
  /** Milliseconds a whole-file transcription may take, upload and processing included. */
  readonly batchTimeoutMs: number
  /** HTTP client; tests supply a stub. */
  readonly fetch?: typeof fetch
  /** Resolve the key at each open; nothing is cached. */
  readonly resolveApiKey: () => Promise<string>
}

/** AssemblyAI `Turn` message fields this provider reads. */
interface TurnMessage {
  readonly type: 'Turn'
  readonly turn_order: number
  readonly end_of_turn: boolean
  readonly transcript: string
  readonly utterance?: string
  readonly speaker_label?: string
  readonly words?: readonly { readonly text: string; readonly start: number; readonly end: number; readonly speaker?: string }[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

/**
 * Decode one AssemblyAI text frame.
 * @param message - parsed JSON frame.
 * @returns segments for `Turn`, a finish for `Termination`, an error for `Error`; nothing for `Begin`.
 */
export function decodeAssemblyAi(message: unknown): AsrWireEvent[] {
  if (!isRecord(message)) return []
  switch (message['type']) {
    case 'Begin':
      return [{ kind: 'ready' }]
    case 'Turn':
      return turnSegments(message as unknown as TurnMessage).map(segment => ({ kind: 'segment', segment }))
    case 'Termination':
      return [{ kind: 'finished' }]
    case 'Error':
      return [{ kind: 'error', message: typeof message['error'] === 'string' ? message['error'] : 'AssemblyAI reported an error' }]
    default:
      return []
  }
}

function turnSegments(turn: TurnMessage): AsrSegment[] {
  const words: AsrWord[] = (turn.words ?? []).map(word => ({
    text: word.text, startMs: word.start, endMs: word.end,
    ...word.speaker === undefined ? {} : { speaker: word.speaker },
  }))
  const text = turn.end_of_turn ? (turn.utterance ?? turn.transcript) : turn.transcript
  if (text.trim().length === 0) return []
  const speakers = new Set(words.map(word => word.speaker))
  if (turn.end_of_turn && speakers.size > 1) return segmentsBySpeaker(words, true)
  const first = words[0]
  const last = words.at(-1)
  const speaker = turn.speaker_label ?? first?.speaker
  return [{
    text: text.trim(),
    ...speaker === undefined ? {} : { speaker },
    startMs: first?.startMs ?? 0,
    endMs: last?.endMs ?? first?.startMs ?? 0,
    final: turn.end_of_turn,
  }]
}

/** Pre-recorded transcript fields this provider reads; times are milliseconds. */
interface TranscriptResponse {
  readonly id?: string
  readonly status?: string
  readonly error?: string
  readonly text?: string
  readonly audio_duration?: number
  readonly utterances?: readonly { readonly speaker?: string; readonly text: string; readonly start: number; readonly end: number }[]
  readonly words?: readonly { readonly text: string; readonly start: number; readonly end: number; readonly speaker?: string | null }[]
}

/**
 * Turn one completed pre-recorded transcript into final segments.
 * @param body - parsed `GET /v2/transcript/{id}` JSON.
 * @returns words broken on speaker changes and pauses; utterances when no word timings arrive; text without timings becomes one segment.
 */
export function decodeAssemblyAiTranscript(body: TranscriptResponse): AsrSegment[] {
  // Utterances are whole speaker turns, minutes long in a lecture; timed words let `segmentsByPause` cut readable lines.
  const words: AsrWord[] = (body.words ?? []).map(word => ({
    text: word.text, startMs: word.start, endMs: word.end,
    ...word.speaker === undefined || word.speaker === null ? {} : { speaker: word.speaker },
  }))
  if (words.length > 0) return segmentsByPause(words)
  if (body.utterances !== undefined && body.utterances.length > 0) {
    return body.utterances.filter(utterance => utterance.text.trim().length > 0).map(utterance => ({
      text: utterance.text.trim(), ...utterance.speaker === undefined ? {} : { speaker: utterance.speaker },
      startMs: utterance.start, endMs: utterance.end, final: true,
    }))
  }
  const text = (body.text ?? '').trim()
  return text.length === 0 ? [] : [{ text, startMs: 0, endMs: body.audio_duration === undefined ? 0 : body.audio_duration * 1000, final: true }]
}

const sleep = (ms: number, signal: AbortSignal): Promise<void> => new Promise((resolve, reject) => {
  const timer = setTimeout(() => { signal.removeEventListener('abort', abort); resolve() }, ms)
  const abort = (): void => { clearTimeout(timer); reject(signal.reason) }
  signal.addEventListener('abort', abort, { once: true })
})

/**
 * Product name of an AssemblyAI model id, e.g. `universal-3-6-pro` → `Universal-3.6 Pro`.
 * @param model - vendor model id.
 * @returns the display name, or the id itself when it does not follow the `universal-<major>[-<minor>][-pro]` pattern.
 */
export function assemblyAiModelName(model: string): string {
  const match = /^universal-(\d+)(?:-(\d+))?(-pro)?$/u.exec(model)
  if (match === null) return model
  return `Universal-${match[1]}${match[2] === undefined ? '' : `.${match[2]}`}${match[3] === undefined ? '' : ' Pro'}`
}

/**
 * Trim a vocabulary to what AssemblyAI accepts: distinct non-empty phrases of at most six words, first `limit` kept.
 * @param vocabulary - favoured words and phrases in priority order.
 * @param limit - the vendor's term cap for this API.
 * @returns the terms to send; empty when none qualify.
 */
export function assemblyAiKeyterms(vocabulary: readonly string[] | undefined, limit: number): string[] {
  const seen = new Set<string>()
  const terms: string[] = []
  for (const raw of vocabulary ?? []) {
    const term = raw.trim().replace(/\s+/gu, ' ')
    const key = term.toLowerCase()
    if (term === '' || term.length > 50 || term.split(' ').length > 6 || seen.has(key)) continue
    seen.add(key)
    terms.push(term)
    if (terms.length >= limit) break
  }
  return terms
}

/** Streams to AssemblyAI's v3 real-time endpoint. */
export class AssemblyAiProvider implements AsrProvider {
  readonly id: AsrProviderId
  readonly label: string
  readonly fileLabel: string
  readonly credentialRef: string

  /** @param options - endpoint, model, bounds, and key resolution. */
  constructor(private readonly options: AssemblyAiProviderOptions) {
    this.id = options.id
    this.label = `AssemblyAI ${assemblyAiModelName(options.speechModel)} Realtime`
    this.fileLabel = `AssemblyAI ${assemblyAiModelName(options.batchSpeechModels[0] ?? 'universal-2')}`
    this.credentialRef = options.credentialRef
  }

  /**
   * Open one stream; the vendor's `Begin` frame marks readiness.
   * @param request - language, diarization, and cancellation.
   * @returns the connected stream.
   */
  async open(request: AsrOpenRequest): Promise<AsrStream> {
    const apiKey = await this.options.resolveApiKey()
    const url = new URL(this.options.endpoint)
    url.searchParams.set('speech_model', this.options.speechModel)
    url.searchParams.set('mode', this.options.mode)
    url.searchParams.set('encoding', 'pcm_s16le')
    url.searchParams.set('sample_rate', '16000')
    url.searchParams.set('speaker_labels', request.diarize ? 'true' : 'false')
    url.searchParams.set('session_heartbeat', 'true')
    if (request.language !== undefined) url.searchParams.set('language_codes', JSON.stringify([request.language]))
    const vocabulary = assemblyAiKeyterms(request.vocabulary, this.options.maxStreamingKeyterms)
    if (vocabulary.length > 0) url.searchParams.set('keyterms_prompt', JSON.stringify(vocabulary))
    const protocol: AsrWireProtocol = {
      readyOnOpen: false,
      farewell: JSON.stringify({ type: 'Terminate' }),
      decode: decodeAssemblyAi,
      vocabularyUpdate: next => JSON.stringify({ type: 'UpdateConfiguration', keyterms_prompt: assemblyAiKeyterms(next, this.options.maxStreamingKeyterms) }),
    }
    return openAsrWebSocket({
      url: url.href,
      headers: { Authorization: apiKey },
      protocol,
      connectTimeoutMs: this.options.connectTimeoutMs,
      endTimeoutMs: this.options.endTimeoutMs,
      signal: request.signal,
    })
  }

  /**
   * Transcribe a finished recording: upload it, submit one transcript job, and poll until it completes.
   * @param request - WAV path, language, diarization, and cancellation.
   * @returns final segments in time order.
   * @throws when the key is missing, a request fails, the vendor reports `error`, or the batch timeout elapses.
   */
  async transcribeFile(request: AsrFileRequest): Promise<AsrSegment[]> {
    const apiKey = await this.options.resolveApiKey()
    const http = this.options.fetch ?? fetch
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(this.options.batchTimeoutMs)])
    const base = this.options.batchEndpoint.replace(/\/+$/u, '')
    const upload = await http(`${base}/v2/upload`, {
      method: 'POST', headers: { Authorization: apiKey, 'Content-Type': 'application/octet-stream' },
      body: await openAsBlob(request.path, { type: 'audio/wav' }), signal,
    })
    if (!upload.ok) throw await vendorHttpError('AssemblyAI', upload)
    const audioUrl = ((await upload.json()) as { upload_url?: string }).upload_url
    if (audioUrl === undefined) throw new Error('AssemblyAI upload returned no upload_url')
    const submit = await http(`${base}/v2/transcript`, {
      method: 'POST', headers: { Authorization: apiKey, 'Content-Type': 'application/json' }, signal,
      body: JSON.stringify({
        audio_url: audioUrl,
        speech_models: this.options.batchSpeechModels,
        speaker_labels: request.diarize,
        ...assemblyAiKeyterms(request.vocabulary, this.options.maxBatchKeyterms).length === 0 ? {} : { keyterms_prompt: assemblyAiKeyterms(request.vocabulary, this.options.maxBatchKeyterms) },
        ...request.language === undefined ? { language_detection: true } : { language_code: request.language },
      }),
    })
    if (!submit.ok) throw await vendorHttpError('AssemblyAI', submit)
    const id = ((await submit.json()) as TranscriptResponse).id
    if (id === undefined) throw new Error('AssemblyAI transcript request returned no id')
    for (;;) {
      await sleep(this.options.pollIntervalMs, signal)
      const poll = await http(`${base}/v2/transcript/${encodeURIComponent(id)}`, { headers: { Authorization: apiKey }, signal })
      if (!poll.ok) throw await vendorHttpError('AssemblyAI', poll)
      const body = await poll.json() as TranscriptResponse
      if (body.status === 'error') throw new Error(`AssemblyAI could not transcribe the recording${body.error === undefined ? '' : `: ${body.error}`}`)
      if (body.status === 'completed') return decodeAssemblyAiTranscript(body)
    }
  }
}
