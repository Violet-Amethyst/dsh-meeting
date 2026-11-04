import { afterEach, describe, expect, it, vi } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import type { CredentialProvider } from '@deepseek-ai/dsh-credentials'
import { AsrCredentialError, resolveAsrApiKey } from '@deepseek-ai/dsh-asr'

const ENV = 'DSH_ASR_TEST_KEY'

afterEach(() => { vi.unstubAllEnvs() })

describe('resolveAsrApiKey', () => {
  it('reads through the credentials seam when mounted and trims the value', async () => {
    const ctx = new Context()
    const seen: string[] = []
    ctx.provide('credentials', {
      resolve: (ref: string) => { seen.push(ref); return Promise.resolve({ value: '  sk-1  ', source: 'file' }) },
    } as unknown as CredentialProvider)
    expect(await resolveAsrApiKey(ctx, 'Vendor', ENV)).toBe('sk-1')
    expect(seen).toEqual([ENV])
  })

  it('falls back to the launch environment without the seam', async () => {
    vi.stubEnv(ENV, 'from-env')
    expect(await resolveAsrApiKey(new Context(), 'Vendor', ENV)).toBe('from-env')
  })

  it('fails loud naming the vendor and the reference when nothing supplies a value', async () => {
    const ctx = new Context()
    ctx.provide('credentials', { resolve: () => Promise.resolve({ value: '   ', source: 'env' }) } as unknown as CredentialProvider)
    await expect(resolveAsrApiKey(ctx, 'Vendor', ENV)).rejects.toThrow(AsrCredentialError)
    await expect(resolveAsrApiKey(new Context(), 'Vendor', ENV)).rejects.toThrow(`Vendor: no API key; store ${ENV}`)
    await expect(resolveAsrApiKey(new Context(), 'Vendor', 'not a ref')).rejects.toThrow('credential ref')
  })
})
