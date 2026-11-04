import { describe, expect, it, vi } from 'vitest'
import { voiceprintProviderId } from '@deepseek-ai/dsh-voiceprint'
import { CamPlusPlusProvider, type CamPlusPlusProviderOptions, type SpeakerEmbeddingExtractor } from '@deepseek-ai/dsh-voiceprint-camplusplus'

const clip = { pcm16: new Uint8Array(8), sampleRate: 16000 as const }

function fakeExtractor(embedding: readonly number[]): SpeakerEmbeddingExtractor {
  return {
    createStream: () => ({ acceptWaveform: () => {} }),
    compute: () => Float32Array.from(embedding),
  }
}

function provider(overrides: Partial<CamPlusPlusProviderOptions> = {}): CamPlusPlusProvider {
  return new CamPlusPlusProvider({
    id: voiceprintProviderId('camplusplus'),
    label: 'CAM++ (3D-Speaker, local)',
    resolveModelPath: () => Promise.resolve('/model.onnx'),
    numThreads: 1,
    matchThreshold: 0.6,
    createExtractor: () => fakeExtractor([1, 0, 0]),
    ...overrides,
  })
}

describe('CamPlusPlusProvider', () => {
  it('enrolls a clip into a plain embedding array', async () => {
    const embedding = await provider().enroll(clip)
    expect(embedding).toEqual([1, 0, 0])
  })

  it('matches a clip whose cosine similarity meets the threshold', async () => {
    const result = await provider({ matchThreshold: 0.6 }).match([1, 0, 0], clip)
    expect(result).toEqual({ isMatch: true, score: 1 })
  })

  it('rejects a clip whose cosine similarity falls short of the threshold', async () => {
    const result = await provider({ matchThreshold: 0.6, createExtractor: () => fakeExtractor([0, 1, 0]) }).match([1, 0, 0], clip)
    expect(result.isMatch).toBe(false)
    expect(result.score).toBeCloseTo(0, 10)
  })

  it('resolves the model and builds the extractor once, reusing it across later calls', async () => {
    const resolveModelPath = vi.fn(() => Promise.resolve('/model.onnx'))
    const createExtractor = vi.fn(() => fakeExtractor([1, 0, 0]))
    const instance = provider({ resolveModelPath, createExtractor })
    await instance.enroll(clip)
    await instance.match([1, 0, 0], clip)
    expect(resolveModelPath).toHaveBeenCalledTimes(1)
    expect(createExtractor).toHaveBeenCalledTimes(1)
  })

  it('does not cache a failed model resolution, so a later call retries', async () => {
    const resolveModelPath = vi.fn()
      .mockRejectedValueOnce(new Error('download failed'))
      .mockResolvedValueOnce('/model.onnx')
    const instance = provider({ resolveModelPath })
    await expect(instance.enroll(clip)).rejects.toThrow('download failed')
    const embedding = await instance.enroll(clip)
    expect(embedding).toEqual([1, 0, 0])
    expect(resolveModelPath).toHaveBeenCalledTimes(2)
  })

  it('shares one in-flight load between concurrent calls instead of building two extractors', async () => {
    let releaseModelPath: (path: string) => void = () => {}
    const pendingModelPath = new Promise<string>((resolve) => { releaseModelPath = resolve })
    const resolveModelPath = vi.fn(() => pendingModelPath)
    const createExtractor = vi.fn(() => fakeExtractor([1, 0, 0]))
    const instance = provider({ resolveModelPath, createExtractor })

    const first = instance.enroll(clip)
    const second = instance.match([1, 0, 0], clip)
    releaseModelPath('/model.onnx')
    await Promise.all([first, second])

    expect(resolveModelPath).toHaveBeenCalledTimes(1)
    expect(createExtractor).toHaveBeenCalledTimes(1)
  })
})
