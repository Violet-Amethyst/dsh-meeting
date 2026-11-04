/**
 * xAI Grok Voice Transcribe provider plugin for the `ctx.asr` seam.
 *
 * @module @deepseek-ai/dsh-asr-xai
 */

import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import { asrProviderId, asrTimeoutFields, resolveAsrApiKey } from '@deepseek-ai/dsh-asr'
import { XaiProvider } from './provider.ts'

export { XaiProvider, decodeXai, decodeXaiBatch, type XaiProviderOptions } from './provider.ts'

/** Cordis plugin name used by loader diagnostics. */
export const name = 'asr-xai'

/** The seam this provider registers into. */
export const inject = ['asr']

/** Registry key of this provider. */
export const XAI_PROVIDER_ID = asrProviderId('xai')

/** Connection facts and bounds; every field has a deployment default. */
export interface Config {
  /** Environment-variable name referencing the API key. */
  readonly apiKeyEnv: string
  /** Speech-to-text WebSocket endpoint. */
  readonly endpoint: string
  /** `model` query value. */
  readonly model: string
  /** Silence in milliseconds before an utterance is final. */
  readonly endpointingMs: number
  /** Milliseconds allowed from connect until the vendor's `transcript.created`. */
  readonly connectTimeoutMs: number
  /** Milliseconds allowed after `audio.done` for the vendor's `transcript.done`. */
  readonly endTimeoutMs: number
  /** REST endpoint used to re-transcribe a finished recording. */
  readonly batchEndpoint: string
  /** Milliseconds one whole-file request may take, upload and processing included. */
  readonly batchTimeoutMs: number
  /** Environment-variable name referencing xAI's separate Management API key; unset disables the balance capability. */
  readonly managementKeyEnv?: string
  /** xAI team id the Management API's balance endpoint is scoped to; required alongside `managementKeyEnv`. */
  readonly teamId?: string
}

const timeouts = asrTimeoutFields({ connectTimeoutMs: 10_000, endTimeoutMs: 5_000 })

export const Config: z<Config> = z.object({
  apiKeyEnv: z.string().role('credential-ref').default('XAI_API_KEY'),
  endpoint: z.string().default('wss://api.x.ai/v1/stt'),
  model: z.string().default('grok-voice-transcribe-2.0'),
  endpointingMs: z.number().step(1).min(0).max(5000).default(400),
  connectTimeoutMs: timeouts.connectTimeoutMs,
  endTimeoutMs: timeouts.endTimeoutMs,
  batchEndpoint: z.string().default('https://api.x.ai/v1/stt'),
  batchTimeoutMs: z.number().step(1).min(1000).default(900_000),
  managementKeyEnv: z.string().role('credential-ref'),
  teamId: z.string(),
})

/**
 * Register the xAI provider on `ctx.asr`.
 * @param ctx - plugin context carrying the ASR registry.
 * @param config - validated connection facts.
 * @throws when exactly one of `managementKeyEnv`/`teamId` is set — the balance capability needs both.
 */
export function apply(ctx: Context, config: Config): void {
  if ((config.managementKeyEnv === undefined) !== (config.teamId === undefined)) {
    throw new Error('asr-xai: managementKeyEnv and teamId must both be set or both omitted')
  }
  const { managementKeyEnv } = config
  ctx.asr.register(new XaiProvider({
    id: XAI_PROVIDER_ID,
    credentialRef: config.apiKeyEnv,
    endpoint: config.endpoint,
    model: config.model,
    endpointingMs: config.endpointingMs,
    connectTimeoutMs: config.connectTimeoutMs,
    endTimeoutMs: config.endTimeoutMs,
    batchEndpoint: config.batchEndpoint,
    batchTimeoutMs: config.batchTimeoutMs,
    resolveApiKey: () => resolveAsrApiKey(ctx, 'xAI', config.apiKeyEnv),
    ...(managementKeyEnv === undefined ? {} : {
      resolveManagementKey: () => resolveAsrApiKey(ctx, 'xAI Management', managementKeyEnv),
      teamId: config.teamId,
    }),
  }))
}
