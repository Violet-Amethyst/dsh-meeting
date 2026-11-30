/**
 * Streaming speech-to-text capability seam. The Service Definition is the
 * registry `ctx.asr`; vendor packages register an {@link AsrProvider} on it
 * and consumers open streams by provider id.
 *
 * @module @deepseek-ai/dsh-asr
 */

import { Service, type Context } from '@deepseek-ai/cordis'
import { brandString } from '@deepseek-ai/dsh-brand'
import type { AsrProvider, AsrProviderId, AsrProviderInfo } from './types.ts'

export type * from './types.ts'
export { asrTimeoutFields, type AsrTimeoutConfig } from './config.ts'
export { DEFAULT_PAUSE_SEGMENTS, distinctKeyterms, segmentsByPause, vendorHttpError, type PauseSegmentOptions } from './batch.ts'
export { AsrCredentialError, resolveAsrApiKey } from './credential.ts'
export {
  AsrSegmentQueue, AsrTransportError, openAsrWebSocket, segmentsBySpeaker,
  type AsrWebSocketOptions, type AsrWireEvent, type AsrWireProtocol, type AsrWord,
} from './ws-stream.ts'

declare module '@deepseek-ai/cordis' {
  interface Context {
    /** Registry of streaming speech-to-text providers. */
    asr: AsrRegistry
  }
}

/**
 * Brand a provider id chosen by a provider package.
 * @param id - lowercase vendor key such as `assemblyai`.
 * @returns the branded id.
 */
export function asrProviderId(id: string): AsrProviderId {
  if (!/^[a-z][a-z0-9-]{0,31}$/u.test(id)) throw new TypeError(`ASR provider id "${id}" must be a lowercase identifier`)
  return brandString<AsrProviderId>(id)
}

/** Provider registry: register with a disposer, look up by id, list for pickers. */
export class AsrRegistry extends Service {
  private readonly providers = new Map<AsrProviderId, AsrProvider>()

  /** @param ctx - Host context owning the registry. */
  constructor(ctx: Context) {
    super(ctx, 'asr')
  }

  /**
   * Register one provider for the calling fiber's lifetime.
   * @param provider - provider whose `id` is the registry key.
   * @returns the disposer removing it; disposal also rides the calling fiber.
   * @throws when a provider with the same id is registered.
   */
  register(provider: AsrProvider): () => void {
    if (this.providers.has(provider.id)) throw new Error(`ASR provider "${provider.id}" is already registered`)
    const dispose = this.ctx.effect(() => {
      this.providers.set(provider.id, provider)
      return () => { this.providers.delete(provider.id) }
    }, 'asr.register()')
    return () => void dispose()
  }

  /**
   * Resolve a provider or fail loud.
   * @param id - registered provider id.
   * @returns the provider.
   * @throws when no provider carries that id.
   */
  get(id: AsrProviderId): AsrProvider {
    const provider = this.providers.get(id)
    if (provider === undefined) {
      throw new Error(`ASR provider "${id}" is not registered; available: ${[...this.providers.keys()].join(', ') || '(none)'}`)
    }
    return provider
  }

  /**
   * Describe every registered provider in registration order.
   * @returns ids and labels for pickers.
   */
  list(): AsrProviderInfo[] {
    return [...this.providers.values()].map(provider => ({
      id: provider.id, label: provider.label, credentialRef: provider.credentialRef,
      ...provider.languages === undefined ? {} : { languages: [...provider.languages] },
      ...provider.fileLanguages === undefined ? {} : { fileLanguages: [...provider.fileLanguages] },
      ...provider.transcribeFile !== undefined && provider.fileLabel !== undefined ? { fileLabel: provider.fileLabel } : {},
    }))
  }
}

export default AsrRegistry
