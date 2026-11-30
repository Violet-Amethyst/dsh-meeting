/**
 * Client-safe type surface of the streaming speech-to-text seam: provider
 * identities, the open request, and the segment stream every provider serves.
 * Types only — no runtime code.
 *
 * @module @deepseek-ai/dsh-asr/types
 */

import type { Branded } from '@deepseek-ai/dsh-brand'

/** Registry key of one speech-to-text provider, chosen by the provider package (`assemblyai`, `xai`, …). */
export type AsrProviderId = Branded<'AsrProviderId'>

/** Audio format every provider accepts: mono 16 kHz signed 16-bit little-endian PCM. */
export interface AsrAudioFormat {
  readonly sampleRate: 16000
  readonly channels: 1
  readonly encoding: 'pcm_s16le'
}

/** What a consumer asks a provider to transcribe. */
export interface AsrOpenRequest {
  /** Language hint accepted by the provider; omission requests automatic detection. */
  readonly language?: string
  /** Whether the provider labels speakers; a provider without diarization emits segments with no `speaker`. */
  readonly diarize: boolean
  /** Words and phrases to favour; a provider without vocabulary support ignores them. */
  readonly vocabulary?: readonly string[]
  /** Ends the stream: audio stops being sent and pending results are dropped. */
  readonly signal: AbortSignal
}

/** What a consumer asks a provider to transcribe from a finished audio file. */
export interface AsrFileRequest {
  /** Absolute path of a 16 kHz mono PCM16 WAV file. */
  readonly path: string
  /** Language hint accepted by the provider; omission requests automatic detection. */
  readonly language?: string
  /** Whether the provider labels speakers. */
  readonly diarize: boolean
  /** Words and phrases to favour; a provider without vocabulary support ignores them. */
  readonly vocabulary?: readonly string[]
  /** Cancels the upload, the polling, and the request. */
  readonly signal: AbortSignal
}

/** One transcript unit, either a provisional partial or a final segment. */
export interface AsrSegment {
  /** Transcript text; a partial may be replaced by later partials until a final arrives. */
  readonly text: string
  /** Provider speaker label as the vendor spells it; absent without diarization. */
  readonly speaker?: string
  /** Segment start relative to the first audio byte, in milliseconds. */
  readonly startMs: number
  /** Segment end relative to the first audio byte, in milliseconds. */
  readonly endMs: number
  /** Whether this text is committed; a partial is superseded by the next partial or final. */
  readonly final: boolean
}

/** One open transcription stream: audio in, segments out, ended once. */
export interface AsrStream {
  /**
   * Send one PCM frame; the stream is ready for audio as soon as `open` resolves.
   * @param pcm16 - mono 16 kHz signed 16-bit little-endian samples.
   */
  write(pcm16: Uint8Array): void
  /**
   * Tell the provider no more audio follows and wait for it to flush.
   * @returns after the provider confirmed the final results or the stream was aborted.
   */
  end(): Promise<void>
  /** Partial and final segments in provider order; the iterable ends after {@link AsrStream.end} or on failure. */
  readonly segments: AsyncIterable<AsrSegment>
  /**
   * Replace the favoured vocabulary for audio sent from now on; absent on providers that cannot change it mid-stream.
   * @param vocabulary - the complete new list, not a delta.
   */
  updateVocabulary?(vocabulary: readonly string[]): void
}

/** Prepaid balance a provider can report; `currency` is the vendor's own lowercase code (e.g. `'usd'`). */
export interface AsrProviderBalance {
  readonly amount: number
  readonly currency: string
}

/** One streaming speech-to-text implementation registered on the seam. */
export interface AsrProvider {
  readonly id: AsrProviderId
  /** Product name shown in provider pickers. */
  readonly label: string
  /** Product name of the whole-file model shown in re-transcription pickers; present exactly when `transcribeFile` is. */
  readonly fileLabel?: string
  /** Environment-variable name of the API key this provider resolves, so a picker can offer to store it. */
  readonly credentialRef: string
  /** Explicit live language choices; `auto` is supported only when listed. */
  readonly languages?: readonly string[]
  /** Accepted choices for file transcription, independently of the live model. */
  readonly fileLanguages?: readonly string[]
  /**
   * Open one transcription stream.
   * @param request - language, diarization, and cancellation.
   * @returns the connected stream; rejects when credentials or the connection fail.
   */
  open(request: AsrOpenRequest): Promise<AsrStream>
  /**
   * Report this deployment's prepaid balance, for providers whose account model has one.
   * @returns the balance, or `null` when this deployment has not configured the capability; rejects on a genuine lookup failure.
   */
  getBalance?(): Promise<AsrProviderBalance | null>
  /**
   * Transcribe one finished recording in a single request instead of a live stream; the result is the
   * provider's best full-context transcript. Absent on providers that only stream.
   * @param request - file path, language, diarization, and cancellation.
   * @returns final segments in time order, in milliseconds from the start of the file; rejects on credential, network, or vendor failure.
   */
  transcribeFile?(request: AsrFileRequest): Promise<AsrSegment[]>
}

/** Provider description served to pickers without exposing the provider object. */
export interface AsrProviderInfo {
  readonly id: AsrProviderId
  readonly label: string
  /** Whole-file model name; present only on providers that can re-transcribe a finished recording. */
  readonly fileLabel?: string
  /** Environment-variable name of the provider's API key. */
  readonly credentialRef: string
  readonly languages?: readonly string[]
  readonly fileLanguages?: readonly string[]
}
