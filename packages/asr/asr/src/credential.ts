/**
 * Per-open API key resolution shared by vendor providers: the credentials seam
 * when mounted, otherwise the launch environment.
 *
 * @module @deepseek-ai/dsh-asr/credential
 */

import type { Context } from '@deepseek-ai/cordis'
import { credentialRef } from '@deepseek-ai/dsh-credentials'
import { launchEnvironmentOf } from '@deepseek-ai/dsh-launch-environment'

/** A provider could not authenticate because the referenced key is absent or blank. */
export class AsrCredentialError extends Error {
  /**
   * @param provider - provider label for the message.
   * @param ref - environment-variable name the deployment references.
   */
  constructor(provider: string, readonly ref: string) {
    super(`${provider}: no API key; store ${ref} through the credentials service or export ${ref} in the launching environment`)
    this.name = 'AsrCredentialError'
  }
}

/**
 * Resolve one provider's API key at the moment of use; nothing is cached across opens.
 * @param ctx - provider plugin context.
 * @param provider - provider label for diagnostics.
 * @param apiKeyEnv - environment-variable name referencing the key.
 * @returns the non-blank key.
 * @throws {AsrCredentialError} when no layer supplies a non-blank value.
 */
export async function resolveAsrApiKey(ctx: Context, provider: string, apiKeyEnv: string): Promise<string> {
  const ref = credentialRef(apiKeyEnv)
  const credentials = ctx.get('credentials')
  const value = credentials !== undefined
    ? (await credentials.resolve(ref))?.value
    : launchEnvironmentOf(ctx).get(ref)?.value
  if (value === undefined || value.trim().length === 0) throw new AsrCredentialError(provider, ref)
  return value.trim()
}
