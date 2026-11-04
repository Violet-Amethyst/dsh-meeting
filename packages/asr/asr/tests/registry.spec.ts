import { describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import AsrRegistry, { asrProviderId, type AsrProvider } from '@deepseek-ai/dsh-asr'

function provider(id: string): AsrProvider {
  return { id: asrProviderId(id), label: id.toUpperCase(), credentialRef: 'K', open: () => Promise.reject(new Error('not opened')) }
}

async function mount(): Promise<Context> {
  const ctx = new Context()
  await ctx.plugin(AsrRegistry)
  return ctx
}

describe('AsrRegistry', () => {
  it('registers, lists in registration order, and resolves by id', async () => {
    const ctx = await mount()
    ctx.asr.register(provider('soniox'))
    ctx.asr.register(provider('xai'))
    expect(ctx.asr.list()).toEqual([{ id: 'soniox', label: 'SONIOX', credentialRef: 'K' }, { id: 'xai', label: 'XAI', credentialRef: 'K' }])
    expect(ctx.asr.get(asrProviderId('xai')).label).toBe('XAI')
  })

  it('refuses a duplicate id and names the available providers on a miss', async () => {
    const ctx = await mount()
    ctx.asr.register(provider('soniox'))
    expect(() => ctx.asr.register(provider('soniox'))).toThrow('already registered')
    expect(() => ctx.asr.get(asrProviderId('nope'))).toThrow('available: soniox')
    const empty = await mount()
    expect(() => empty.asr.get(asrProviderId('nope'))).toThrow('available: (none)')
  })

  it('removes a provider through its disposer and with its registering fiber', async () => {
    const ctx = await mount()
    const dispose = ctx.asr.register(provider('soniox'))
    dispose()
    expect(ctx.asr.list()).toEqual([])
    const fork = await ctx.plugin({ inject: ['asr'], apply: (scope: Context) => { scope.asr.register(provider('xai')) } })
    expect(ctx.asr.list()).toEqual([{ id: 'xai', label: 'XAI', credentialRef: 'K' }])
    await fork.dispose()
    expect(ctx.asr.list()).toEqual([])
  })

  it('brands only lowercase identifiers', () => {
    expect(asrProviderId('assemblyai')).toBe('assemblyai')
    expect(() => asrProviderId('Assembly AI')).toThrow('lowercase identifier')
  })
})
