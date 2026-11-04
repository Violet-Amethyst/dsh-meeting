/**
 * Minimal ambient types for the subset of `sherpa-onnx-node`'s untyped
 * JavaScript API this package calls. `sherpa-onnx-node` ships no TypeScript
 * declarations of its own (verified against its published `package.json`),
 * so this file exists only to type-check this package's own use of it —
 * it is not a full binding surface.
 * @module @deepseek-ai/dsh-voiceprint-camplusplus/src/sherpa-onnx-node
 */

declare module 'sherpa-onnx-node' {
  /** Constructor options for {@link SpeakerEmbeddingExtractor}. */
  export interface SpeakerEmbeddingExtractorConfig {
    /** Local path to a speaker-embedding `.onnx` model (CAM++, WeSpeaker, or 3D-Speaker family). */
    readonly model: string
    /** ONNX Runtime CPU threads; omission uses the addon's own default. */
    readonly numThreads?: number
    readonly debug?: boolean
    readonly provider?: string
  }

  /** One accumulating audio buffer fed to an extractor before {@link SpeakerEmbeddingExtractor.compute}. */
  export interface OnlineStream {
    /**
     * Append audio samples.
     * @param options - samples normalized to `[-1, 1]`; sherpa-onnx resamples internally if `sampleRate` differs
     * from the model's expectation.
     */
    acceptWaveform(options: { sampleRate: number; samples: Float32Array }): void
  }

  /** Native embedding extractor: one instance per loaded model, reused across calls. */
  export class SpeakerEmbeddingExtractor {
    constructor(config: SpeakerEmbeddingExtractorConfig)
    /** Embedding dimension the loaded model produces. */
    readonly dim: number
    createStream(): OnlineStream
    isReady(stream: OnlineStream): boolean
    /**
     * Derive the embedding from every sample accepted by `stream` so far.
     * @param enableExternalBuffer - addon-internal buffer-reuse hint; `true` matches the upstream examples.
     */
    compute(stream: OnlineStream, enableExternalBuffer?: boolean): Float32Array
  }
}
