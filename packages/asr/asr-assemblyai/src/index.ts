/**
 * AssemblyAI provider plugin for the `ctx.asr` seam.
 *
 * @module @deepseek-ai/dsh-asr-assemblyai
 */

import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import { asrProviderId, asrTimeoutFields, resolveAsrApiKey } from '@deepseek-ai/dsh-asr'
import { AssemblyAiProvider } from './provider.ts'

export { AssemblyAiProvider, assemblyAiKeyterms, assemblyAiModelName, decodeAssemblyAi, decodeAssemblyAiTranscript, type AssemblyAiProviderOptions } from './provider.ts'

/** Cordis plugin name used by loader diagnostics. */
export const name = 'asr-assemblyai'

/** The seam this provider registers into. */
export const inject = ['asr']

/** Registry key of this provider. */
export const ASSEMBLYAI_PROVIDER_ID = asrProviderId('assemblyai')

/** Connection facts and bounds; every field has a deployment default. */
export interface Config {
  /** Environment-variable name referencing the API key. */
  readonly apiKeyEnv: string
  /** Streaming v3 WebSocket endpoint. */
  readonly endpoint: string
  /** `speech_model` query value. */
  readonly speechModel: string
  /** Latency/accuracy preset sent as `mode`. */
  readonly mode: 'max_accuracy' | 'balanced' | 'min_latency'
  /** Milliseconds allowed from connect until the vendor's `Begin`. */
  readonly connectTimeoutMs: number
  /** Milliseconds allowed after `Terminate` for the vendor's `Termination`. */
  readonly endTimeoutMs: number
  /** REST base URL used to re-transcribe a finished recording. */
  readonly batchEndpoint: string
  /** `speech_models` priority list sent with a whole-file transcript request; the first entry names the re-transcription model in pickers. */
  readonly batchSpeechModels: readonly string[]
  /** Most vocabulary terms sent with a streaming session (vendor cap 100). */
  readonly maxStreamingKeyterms: number
  /** Most vocabulary terms sent with a whole-file request (vendor cap 1000). */
  readonly maxBatchKeyterms: number
  /** Milliseconds between status polls of a whole-file transcript. */
  readonly pollIntervalMs: number
  /** Milliseconds a whole-file transcription may take, upload and processing included. */
  readonly batchTimeoutMs: number
}

const timeouts = asrTimeoutFields({ connectTimeoutMs: 10_000, endTimeoutMs: 5_000 })

export const Config: z<Config> = z.object({
  apiKeyEnv: z.string().role('credential-ref').default('ASSEMBLYAI_API_KEY'),
  endpoint: z.string().default('wss://streaming.assemblyai.com/v3/ws'),
  speechModel: z.string().default('universal-3-6-pro'),
  mode: z.union(['max_accuracy', 'balanced', 'min_latency'] as const).default('max_accuracy'),
  connectTimeoutMs: timeouts.connectTimeoutMs,
  endTimeoutMs: timeouts.endTimeoutMs,
  batchEndpoint: z.string().default('https://api.assemblyai.com'),
  batchSpeechModels: z.array(z.string()).default(['universal-3-6-pro', 'universal-3-5-pro', 'universal-2']),
  maxStreamingKeyterms: z.number().step(1).min(0).max(100).default(100),
  maxBatchKeyterms: z.number().step(1).min(0).max(1000).default(1000),
  pollIntervalMs: z.number().step(1).min(250).default(3000),
  batchTimeoutMs: z.number().step(1).min(1000).default(1_800_000),
})

/**
 * Register the AssemblyAI provider on `ctx.asr`.
 * @param ctx - plugin context carrying the ASR registry.
 * @param config - validated connection facts.
 */
export function apply(ctx: Context, config: Config): void {
  ctx.asr.register(new AssemblyAiProvider({
    id: ASSEMBLYAI_PROVIDER_ID,
    credentialRef: config.apiKeyEnv,
    endpoint: config.endpoint,
    speechModel: config.speechModel,
    mode: config.mode,
    connectTimeoutMs: config.connectTimeoutMs,
    endTimeoutMs: config.endTimeoutMs,
    batchEndpoint: config.batchEndpoint,
    batchSpeechModels: config.batchSpeechModels,
    maxStreamingKeyterms: config.maxStreamingKeyterms,
    maxBatchKeyterms: config.maxBatchKeyterms,
    pollIntervalMs: config.pollIntervalMs,
    batchTimeoutMs: config.batchTimeoutMs,
    resolveApiKey: () => resolveAsrApiKey(ctx, 'AssemblyAI', config.apiKeyEnv),
  }))
}
