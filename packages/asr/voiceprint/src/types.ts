/**
 * Client-safe type surface of the local speaker-verification seam: provider
 * identity, the audio clip a provider consumes, and the enroll/match
 * contract every provider serves. Types only — no runtime code.
 *
 * @module @deepseek-ai/dsh-voiceprint/types
 */

import type { Branded } from '@deepseek-ai/dsh-brand'

/** Registry key of one speaker-verification provider, chosen by the provider package (`camplusplus`, …). */
export type VoiceprintProviderId = Branded<'VoiceprintProviderId'>

/** A short audio clip a provider embeds or matches: mono 16 kHz signed 16-bit little-endian PCM, the same format the ASR seam uses. */
export interface VoiceprintAudioClip {
  readonly pcm16: Uint8Array
  readonly sampleRate: 16000
}

/** One enrolled speaker embedding. Opaque and JSON-safe so it round-trips through durable storage without a provider-specific codec. */
export type VoiceEmbedding = readonly number[]

/** Outcome of comparing a candidate clip against an enrolled embedding. */
export interface VoiceprintMatchResult {
  /** Whether the candidate clip is judged to be the enrolled speaker, per the provider's own threshold. */
  readonly isMatch: boolean
  /** Similarity score the provider computed; range and meaning are provider-defined, `isMatch` is the portable signal. */
  readonly score: number
}

/** One local speaker-verification implementation registered on the seam. */
export interface VoiceprintProvider {
  readonly id: VoiceprintProviderId
  /** Product name shown in provider pickers. */
  readonly label: string
  /**
   * Derive a reusable embedding from a reference clip of one speaker.
   * @param clip - a clean, single-speaker enrollment recording.
   * @returns the embedding to persist and match future clips against.
   */
  enroll(clip: VoiceprintAudioClip): Promise<VoiceEmbedding>
  /**
   * Compare a candidate clip against a previously enrolled embedding.
   * @param profile - the embedding returned by an earlier {@link VoiceprintProvider.enroll} call.
   * @param clip - the candidate clip to test.
   * @returns whether the clip matches the enrolled speaker, and the provider's similarity score.
   */
  match(profile: VoiceEmbedding, clip: VoiceprintAudioClip): Promise<VoiceprintMatchResult>
}

/** Provider description served to pickers without exposing the provider object. */
export interface VoiceprintProviderInfo {
  readonly id: VoiceprintProviderId
  readonly label: string
}
