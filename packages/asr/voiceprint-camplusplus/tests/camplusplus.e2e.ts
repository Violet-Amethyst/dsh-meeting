import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { Config, createCamPlusPlusProvider, defaultModelCachePath } from '@deepseek-ai/dsh-voiceprint-camplusplus'

// This test downloads the real ~27 MB CAM++ weights on first run (cached at
// `defaultModelCachePath()` after) and loads the real native `sherpa-onnx-node`
// addon — unlike the rest of this package's tests, which mock both. It self-skips
// unless explicitly opted into, so `pnpm run test`/`test:coverage` never triggers
// a network download or a native-addon load.
const maybe = process.env['DSH_VOICEPRINT_E2E'] === '1' ? describe : describe.skip

/** Six seconds of synthesized English speech, mono 16 kHz PCM16 — shared with the ASR seam's own e2e fixtures. */
const FIXTURE = new URL('../../asr/tests/fixtures/hello-16k.pcm', import.meta.url)

maybe('camplusplus real model', () => {
  it('recognizes the same speaker across two clips and rejects unrelated noise', async () => {
    const config = Config({} as unknown as Config)
    const pcm16 = new Uint8Array(readFileSync(FIXTURE))
    const half = Math.floor(pcm16.byteLength / 2 / 2) * 2
    const enrollClip = { pcm16: pcm16.subarray(0, half), sampleRate: 16000 as const }
    const matchClip = { pcm16: pcm16.subarray(half), sampleRate: 16000 as const }
    const noise16 = new Uint8Array(half)
    // getRandomValues fills at most 65,536 bytes per call.
    for (let offset = 0; offset < half; offset += 65_536) crypto.getRandomValues(noise16.subarray(offset, offset + 65_536))
    const noiseClip = { pcm16: noise16, sampleRate: 16000 as const }

    const provider = createCamPlusPlusProvider(config)
    const profile = await provider.enroll(enrollClip)
    const sameSpeaker = await provider.match(profile, matchClip)
    const noise = await provider.match(profile, noiseClip)

    expect(sameSpeaker.isMatch).toBe(true)
    expect(sameSpeaker.score).toBeGreaterThan(noise.score)
  }, 120_000)

  it('caches the download at the documented path', () => {
    expect(defaultModelCachePath().endsWith('campplus.onnx')).toBe(true)
  })
})
