/**
 * Local speaker-verification capability seam. The Service Definition is the
 * registry `ctx.voiceprint`; a provider package registers a
 * {@link VoiceprintProvider} on it, and a consumer enrolls one reference
 * clip, then matches later clips against the stored embedding.
 *
 * @module @deepseek-ai/dsh-voiceprint
 */

import { Service, type Context } from '@deepseek-ai/cordis'
import { brandString } from '@deepseek-ai/dsh-brand'
import type { VoiceprintProvider, VoiceprintProviderId, VoiceprintProviderInfo } from './types.ts'

export type * from './types.ts'
export { VOICEPRINT_SELF_KEY, VOICEPRINT_SAMPLE_KEYS, voiceprintDomainSpec, voiceprintProfileRecord, type VoiceprintProfileRecord } from './spec.ts'

declare module '@deepseek-ai/cordis' {
  interface Context {
    /** Registry of local speaker-verification providers. */
    voiceprint: VoiceprintRegistry
  }
}

/**
 * Brand a provider id chosen by a provider package.
 * @param id - lowercase vendor key such as `camplusplus`.
 * @returns the branded id.
 */
export function voiceprintProviderId(id: string): VoiceprintProviderId {
  if (!/^[a-z][a-z0-9-]{0,31}$/u.test(id)) throw new TypeError(`Voiceprint provider id "${id}" must be a lowercase identifier`)
  return brandString<VoiceprintProviderId>(id)
}

/** Provider registry: register with a disposer, look up by id, list for pickers. */
export class VoiceprintRegistry extends Service {
  private readonly providers = new Map<VoiceprintProviderId, VoiceprintProvider>()

  /** @param ctx - Host context owning the registry. */
  constructor(ctx: Context) {
    super(ctx, 'voiceprint')
  }

  /**
   * Register one provider for the calling fiber's lifetime.
   * @param provider - provider whose `id` is the registry key.
   * @returns the disposer removing it; disposal also rides the calling fiber.
   * @throws when a provider with the same id is registered.
   */
  register(provider: VoiceprintProvider): () => void {
    if (this.providers.has(provider.id)) throw new Error(`Voiceprint provider "${provider.id}" is already registered`)
    const dispose = this.ctx.effect(() => {
      this.providers.set(provider.id, provider)
      return () => { this.providers.delete(provider.id) }
    }, 'voiceprint.register()')
    return () => void dispose()
  }

  /**
   * Resolve a provider or fail loud.
   * @param id - registered provider id.
   * @returns the provider.
   * @throws when no provider carries that id.
   */
  get(id: VoiceprintProviderId): VoiceprintProvider {
    const provider = this.providers.get(id)
    if (provider === undefined) {
      throw new Error(`Voiceprint provider "${id}" is not registered; available: ${[...this.providers.keys()].join(', ') || '(none)'}`)
    }
    return provider
  }

  /**
   * Describe every registered provider in registration order.
   * @returns ids and labels for pickers.
   */
  list(): VoiceprintProviderInfo[] {
    return [...this.providers.values()].map(provider => ({ id: provider.id, label: provider.label }))
  }
}

export default VoiceprintRegistry
