import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { Config, XaiProvider, XAI_PROVIDER_ID } from '@deepseek-ai/dsh-asr-xai'
import type { AsrSegment } from '@deepseek-ai/dsh-asr'

const apiKey = process.env['XAI_API_KEY']
const maybe = apiKey !== undefined && apiKey.length > 0 ? describe : describe.skip

/** Six seconds of synthesized English speech, mono 16 kHz PCM16. */
const FIXTURE = new URL('../../asr/tests/fixtures/hello-16k.pcm', import.meta.url)

maybe('xai real API', () => {
  it('transcribes the spoken fixture into at least one final segment', async () => {
    const config = Config({} as unknown as Config)
    const provider = new XaiProvider({
      id: XAI_PROVIDER_ID, credentialRef: 'TEST_KEY', endpoint: config.endpoint, model: 'grok-voice-transcribe-2.0', endpointingMs: 400,
      connectTimeoutMs: config.connectTimeoutMs, endTimeoutMs: config.endTimeoutMs,
      resolveApiKey: () => Promise.resolve(apiKey ?? ''),
    })
    const stream = await provider.open({ diarize: true, language: 'en', signal: AbortSignal.timeout(60_000) })
    const pcm = readFileSync(FIXTURE)
    // Real-time pacing: 100 ms frames of 3200 bytes.
    for (let offset = 0; offset < pcm.byteLength; offset += 3200) {
      stream.write(new Uint8Array(pcm.subarray(offset, offset + 3200)))
      await new Promise(resolve => setTimeout(resolve, 100))
    }
    await stream.end()
    const segments: AsrSegment[] = []
    for await (const segment of stream.segments) segments.push(segment)
    const finals = segments.filter(segment => segment.final)
    expect(finals.length).toBeGreaterThan(0)
    expect(finals.map(segment => segment.text).join(' ').toLowerCase()).toContain('fox')
  }, 90_000)
})
