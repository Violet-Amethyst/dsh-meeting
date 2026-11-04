/**
 * Mic-channel speaker verification: retains a short rolling window of raw
 * mic PCM16 so a just-finalized segment's audio can be sliced out and
 * checked against the enrolled voice. Used only when there is no clean,
 * separately captured "everyone else" channel to trust the mic as `me`
 * outright — see `MeetingStartRequest.headphonesDetected`.
 * @module @deepseek-ai/dsh-api-meeting-controller/src/mic-verification
 */

import type { VoiceEmbedding, VoiceprintProvider } from '@deepseek-ai/dsh-voiceprint'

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
 * buffer plus the enrolled profile to check finalized segments against.
 */
export class MicVerification {
  private readonly frames: MicAudioFrame[] = []
  private bytesWritten = 0

  /**
   * @param provider - the voiceprint provider that produced `profile`.
   * @param profile - the enrolled embedding to match candidate clips against.
   * @param retentionMs - how much trailing audio to keep, bounding memory use for a long-running meeting.
   */
  constructor(
    private readonly provider: VoiceprintProvider,
    private readonly profile: VoiceEmbedding,
    private readonly retentionMs: number,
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
   * @returns `'me'` when the sliced audio matches the enrolled voice, `'other'` when it does not — including
   * when the range fell outside the retention window, so an unverifiable segment is never silently attributed
   * to the enrolled user.
   */
  async speakerFor(startMs: number, endMs: number): Promise<string> {
    const bytes = this.slice(startMs, endMs)
    if (bytes.byteLength === 0) return 'other'
    const { isMatch } = await this.provider.match(this.profile, { pcm16: bytes, sampleRate: 16000 })
    return isMatch ? 'me' : 'other'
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
