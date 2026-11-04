/**
 * CAM++ speaker-verification provider: wraps a native speaker-embedding
 * extractor with this harness's `VoiceprintProvider` contract.
 * @module @deepseek-ai/dsh-voiceprint-camplusplus/src/provider
 */

import type { VoiceEmbedding, VoiceprintAudioClip, VoiceprintMatchResult, VoiceprintProvider, VoiceprintProviderId } from '@deepseek-ai/dsh-voiceprint'
import { cosineSimilarity } from './similarity.ts'

/** The part of a native speaker-embedding extractor this provider calls; `sherpa-onnx-node`'s extractor satisfies it. */
export interface SpeakerEmbeddingExtractor {
  /** @returns a fresh stream that accepts one clip's samples. */
  createStream(): { acceptWaveform(input: { sampleRate: number; samples: Float32Array }): void }
  /** @param stream - a stream that has accepted the clip. @returns the clip's embedding. */
  compute(stream: ReturnType<SpeakerEmbeddingExtractor['createStream']>): Float32Array
}

/** Deployment facts a `CamPlusPlusProvider` needs beyond the seam contract. */
export interface CamPlusPlusProviderOptions {
  readonly id: VoiceprintProviderId
  readonly label: string
  /**
   * Resolves the local `.onnx` path on first use — downloading and caching
   * it first when no local override is configured. Called at most once per
   * successful load; a rejection is not cached, so a later call retries.
   */
  readonly resolveModelPath: () => Promise<string>
  /** ONNX Runtime CPU threads sherpa-onnx-node uses for inference. */
  readonly numThreads: number
  /** Cosine-similarity floor `match` treats as the same speaker. */
  readonly matchThreshold: number
  /**
   * Builds the native extractor for a resolved model path. Kept as an
   * injected seam, separate from resolving the model path, so this
   * provider's own orchestration (lazy load, failure retry, threshold
   * comparison) is unit-testable without loading the real native addon.
   */
  readonly createExtractor: (modelPath: string, numThreads: number) => SpeakerEmbeddingExtractor
}

/** Convert mono 16-bit little-endian PCM into the `[-1, 1]` float samples the extractor expects. */
function pcm16ToFloat32(pcm16: Uint8Array): Float32Array {
  const view = new DataView(pcm16.buffer, pcm16.byteOffset, pcm16.byteLength)
  const samples = new Float32Array(pcm16.byteLength / 2)
  for (let index = 0; index < samples.length; index++) samples[index] = view.getInt16(index * 2, true) / 32768
  return samples
}

/**
 * Local speaker verification via 3D-Speaker's CAM++ embedding model. The
 * extractor (and the model download/cache step behind it) is resolved
 * lazily on first use and shared across every later `enroll`/`match` call,
 * so a platform without a matching prebuilt native binary, or a failed
 * download, only surfaces when this provider is actually used, not at
 * plugin load.
 */
export class CamPlusPlusProvider implements VoiceprintProvider {
  readonly id: VoiceprintProviderId
  readonly label: string
  private readonly options: CamPlusPlusProviderOptions
  private extractor: SpeakerEmbeddingExtractor | undefined
  private loading: Promise<SpeakerEmbeddingExtractor> | undefined

  /** @param options - provider id, model resolution, and inference settings. */
  constructor(options: CamPlusPlusProviderOptions) {
    this.id = options.id
    this.label = options.label
    this.options = options
  }

  private async loadExtractor(): Promise<SpeakerEmbeddingExtractor> {
    if (this.extractor !== undefined) return this.extractor
    this.loading ??= this.initializeExtractor().catch((error: unknown) => {
      this.loading = undefined
      throw error
    })
    const extractor = await this.loading
    this.extractor = extractor
    this.loading = undefined
    return extractor
  }

  private async initializeExtractor(): Promise<SpeakerEmbeddingExtractor> {
    const modelPath = await this.options.resolveModelPath()
    return this.options.createExtractor(modelPath, this.options.numThreads)
  }

  private async embed(clip: VoiceprintAudioClip): Promise<Float32Array> {
    const extractor = await this.loadExtractor()
    const stream = extractor.createStream()
    stream.acceptWaveform({ sampleRate: clip.sampleRate, samples: pcm16ToFloat32(clip.pcm16) })
    return extractor.compute(stream)
  }

  /** @inheritdoc */
  async enroll(clip: VoiceprintAudioClip): Promise<VoiceEmbedding> {
    return Array.from(await this.embed(clip))
  }

  /** @inheritdoc */
  async match(profile: VoiceEmbedding, clip: VoiceprintAudioClip): Promise<VoiceprintMatchResult> {
    const score = cosineSimilarity(profile, Array.from(await this.embed(clip)))
    return { isMatch: score >= this.options.matchThreshold, score }
  }
}
