/**
 * Mic-channel speaker verification: retains a short rolling window of raw
 * mic PCM16 so a just-finalized segment's audio can be sliced out and
 * checked against the user's reference samples.
 * @module @deepseek-ai/dsh-api-meeting-controller/src/mic-verification
 */

import type { VoiceEmbedding, VoiceprintProvider } from '@deepseek-ai/dsh-voiceprint'
import type { VoiceprintSample } from './types.ts'

export type MicVoiceProfiles = Partial<Record<VoiceprintSample, {
  readonly provider: VoiceprintProvider
  readonly embedding: VoiceEmbedding
}>>

/** One retained frame of mic audio, timestamped relative to the channel's first byte. */
interface MicAudioFrame {
  readonly startMs: number
  readonly endMs: number
  readonly bytes: Uint8Array
}

/** Mono 16 kHz signed 16-bit PCM: two bytes per sample, 16 samples per millisecond. */
const BYTES_PER_MS = 32

/**
 * Live mic-verification state for one recording meeting: a rolling audio
 * buffer plus the reference profiles to check finalized segments against.
 */
export class MicVerification {
  private readonly frames: MicAudioFrame[] = []
  private bytesWritten = 0

  /**
   * @param profiles - available samples, each with the provider that enrolled it.
   * @param retentionMs - how much trailing audio to keep, bounding memory use for a long-running meeting.
   * @param language - meeting language used to order samples for mixed or unclassified text.
   */
  constructor(
    private readonly profiles: Readonly<MicVoiceProfiles>,
    private readonly retentionMs: number,
    private readonly language: string,
  ) {}

  /**
   * Append one PCM16 frame written to the mic channel, timestamping it from
   * the cumulative byte count, then drop frames older than the retention
   * window.
   * @param pcm16 - mono 16 kHz signed 16-bit little-endian samples.
   */
  append(pcm16: Uint8Array): void {
    const startMs = this.bytesWritten / BYTES_PER_MS
    this.bytesWritten += pcm16.byteLength
    const endMs = this.bytesWritten / BYTES_PER_MS
    this.frames.push({ startMs, endMs, bytes: pcm16 })
    const cutoff = endMs - this.retentionMs
    while ((this.frames[0]?.endMs ?? Number.POSITIVE_INFINITY) <= cutoff) this.frames.shift()
  }

  /**
   * Decide whether a finalized segment's time range is the enrolled speaker.
   * @param startMs - segment start, milliseconds since the mic channel began.
   * @param endMs - segment end, milliseconds since the mic channel began.
   * @param text - final transcription, used to choose reference samples only.
   * @returns `'me'` when the sliced audio matches the enrolled voice, `'other'` when it does not — including
   * when the range fell outside the retention window, so an unverifiable segment is never silently attributed
   * to the enrolled user.
   */
  async speakerFor(startMs: number, endMs: number, text: string): Promise<string> {
    const bytes = this.slice(startMs, endMs)
    if (bytes.byteLength === 0) return 'other'
    const han = /\p{Script=Han}/u.test(text)
    const latin = /\p{Script=Latin}/u.test(text)
    const singleLanguage = han !== latin && (this.language === 'zh' || this.language === 'en')
    const language = han && !latin ? 'zh' : latin && !han ? 'en' : this.language === 'zh' ? 'zh' : 'en'
    const primary = this.profiles[language]
    const secondary = this.profiles[language === 'zh' ? 'en' : 'zh']
    // Keep one threshold check for a clear language. A mixed turn may match either modern sample.
    const candidates = singleLanguage ? [primary ?? this.profiles.legacy ?? secondary]
      : [primary ?? secondary ?? this.profiles.legacy, primary === undefined ? undefined : secondary]
    for (const profile of candidates) {
      if (profile === undefined) continue
      const { isMatch } = await profile.provider.match(profile.embedding, { pcm16: bytes, sampleRate: 16000 })
      if (isMatch) return 'me'
    }
    return 'other'
  }

  private slice(startMs: number, endMs: number): Uint8Array {
    const overlapping = this.frames.filter(frame => frame.endMs > startMs && frame.startMs < endMs)
    if (overlapping.length === 0) return new Uint8Array(0)
    const totalBytes = overlapping.reduce((sum, frame) => sum + frame.bytes.byteLength, 0)
    const combined = new Uint8Array(totalBytes)
    let offset = 0
    for (const frame of overlapping) {
      combined.set(frame.bytes, offset)
      offset += frame.bytes.byteLength
    }
    return combined
  }
}
