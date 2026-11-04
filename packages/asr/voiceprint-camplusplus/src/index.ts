/**
 * CAM++ provider plugin for the `ctx.voiceprint` seam.
 * @module @deepseek-ai/dsh-voiceprint-camplusplus
 */

import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import { voiceprintProviderId } from '@deepseek-ai/dsh-voiceprint'
import { CamPlusPlusProvider } from './provider.ts'
import { resolveModelPath } from './model-cache.ts'
import { requireSherpaOnnx } from './sherpa.ts'

export { CamPlusPlusProvider, type CamPlusPlusProviderOptions, type SpeakerEmbeddingExtractor } from './provider.ts'
export { cosineSimilarity } from './similarity.ts'
export { defaultModelCachePath, resolveModelPath } from './model-cache.ts'

/** Cordis plugin name used by loader diagnostics. */
export const name = 'voiceprint-camplusplus'

/** The seam this provider registers into. */
export const inject = ['voiceprint']

/** Registry key of this provider. */
export const CAMPLUSPLUS_PROVIDER_ID = voiceprintProviderId('camplusplus')

/**
 * First-party sherpa-onnx release asset: CAM++ trained for mixed Chinese and
 * English speech (3D-Speaker / ModelScope, Apache-2.0), re-published by the
 * `k2-fsa/sherpa-onnx` project's own GitHub release rather than a
 * third-party mirror.
 */
const DEFAULT_MODEL_URL = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/speaker-recongition-models/3dspeaker_speech_campplus_sv_zh_en_16k-common_advanced.onnx'

/** Deployment facts for the local CAM++ provider; every field has a default. */
export interface Config {
  /** Local `.onnx` path; empty means "download once to the cache and reuse it". */
  readonly modelPath: string
  /** Source URL for the one-time download when `modelPath` is empty. */
  readonly modelUrl: string
  /** ONNX Runtime CPU threads sherpa-onnx-node uses for inference. */
  readonly numThreads: number
  /** Cosine-similarity floor `match` treats as the same speaker; sherpa-onnx's own speaker-identification example uses this value. */
  readonly matchThreshold: number
}

export const Config: z<Config> = z.object({
  modelPath: z.string().default(''),
  modelUrl: z.string().default(DEFAULT_MODEL_URL),
  numThreads: z.number().min(1).default(1),
  matchThreshold: z.number().min(-1).max(1).default(0.6),
})

/**
 * Build a `CamPlusPlusProvider` from validated `Config`, wired to the real
 * model download/cache step and the real native extractor. Separated from
 * `apply` so a caller outside a Cordis context (this package's own e2e
 * test) can construct the same provider without mounting a registry.
 * @param config - validated model and inference settings.
 * @returns the provider, ready to register or call directly.
 */
export function createCamPlusPlusProvider(config: Config): CamPlusPlusProvider {
  return new CamPlusPlusProvider({
    id: CAMPLUSPLUS_PROVIDER_ID,
    label: 'CAM++ (3D-Speaker, local)',
    /* v8 ignore next -- real download wiring; exercised by the opt-in camplusplus.e2e.ts, not the unit suite. */
    resolveModelPath: () => resolveModelPath(config.modelPath, config.modelUrl),
    numThreads: config.numThreads,
    matchThreshold: config.matchThreshold,
    /* v8 ignore next -- real native-addon wiring; exercised by the opt-in camplusplus.e2e.ts, not the unit suite. */
    createExtractor: (modelPath, numThreads) => new (requireSherpaOnnx()).SpeakerEmbeddingExtractor({ model: modelPath, numThreads }),
  })
}

/**
 * Register the CAM++ provider on `ctx.voiceprint`.
 * @param ctx - plugin context carrying the voiceprint registry.
 * @param config - validated model and inference settings.
 */
export function apply(ctx: Context, config: Config): void {
  ctx.voiceprint.register(createCamPlusPlusProvider(config))
}
