import { describe, expect, it, vi } from 'vitest'
import type { VoiceprintMatchResult, VoiceprintProvider } from '@deepseek-ai/dsh-voiceprint'
import { voiceprintProviderId } from '@deepseek-ai/dsh-voiceprint'
import { MicVerification } from '../src/mic-verification.ts'

function frame(ms: number): Uint8Array {
  // 32 bytes per millisecond of mono 16 kHz PCM16.
  return new Uint8Array(ms * 32)
}

function fakeProvider(match: (clip: { pcm16: Uint8Array }) => VoiceprintMatchResult): VoiceprintProvider {
  return {
    id: voiceprintProviderId('fake'),
    label: 'Fake',
    enroll: () => Promise.reject(new Error('not used')),
    match: (_profile, clip) => Promise.resolve(match(clip)),
  }
}

function verifyLegacy(provider: VoiceprintProvider, retentionMs = 30_000) {
  return new MicVerification({ legacy: { provider, embedding: [1, 0] } }, retentionMs, 'en')
}

describe('MicVerification', () => {
  it('matches a segment sliced from the frames written so far', async () => {
    const match = vi.fn((_clip: { pcm16: Uint8Array }) => ({ isMatch: true, score: 0.9 }))
    const verification = verifyLegacy(fakeProvider(match))
    verification.append(frame(500))
    verification.append(frame(500))
    const speaker = await verification.speakerFor(200, 800, 'Testing the audio')
    expect(speaker).toBe('me')
    expect(match).toHaveBeenCalledOnce()
    // The slice covers every frame overlapping [200, 800): both 500 ms frames.
    expect(match.mock.calls[0]![0].pcm16.byteLength).toBe(frame(1000).byteLength)
  })

  it('returns other when the provider reports no match', async () => {
    const verification = verifyLegacy(fakeProvider(() => ({ isMatch: false, score: 0.1 })))
    verification.append(frame(1000))
    expect(await verification.speakerFor(0, 500, 'Testing the audio')).toBe('other')
  })

  it('returns other without calling the provider when nothing overlaps the requested range', async () => {
    const match = vi.fn(() => ({ isMatch: true, score: 1 }))
    const verification = verifyLegacy(fakeProvider(match))
    verification.append(frame(100))
    expect(await verification.speakerFor(5000, 5500, 'Testing the audio')).toBe('other')
    expect(match).not.toHaveBeenCalled()
  })

  it('drops frames older than the retention window as new audio arrives', async () => {
    const match = vi.fn(() => ({ isMatch: true, score: 1 }))
    const verification = verifyLegacy(fakeProvider(match), 500)
    verification.append(frame(300)) // covers [0, 300)
    verification.append(frame(300)) // covers [300, 600); cutoff = 600 - 500 = 100, still keeps [0, 300)
    verification.append(frame(300)) // covers [600, 900); cutoff = 900 - 500 = 400, now drops [0, 300)
    expect(await verification.speakerFor(0, 300, 'Testing the audio')).toBe('other')
    expect(match).not.toHaveBeenCalled()
    expect(await verification.speakerFor(600, 900, 'Testing the audio')).toBe('me')
  })
})
