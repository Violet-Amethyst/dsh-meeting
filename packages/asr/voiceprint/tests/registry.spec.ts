import { describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import VoiceprintRegistry, { voiceprintProviderId, type VoiceprintProvider } from '@deepseek-ai/dsh-voiceprint'

function provider(id: string): VoiceprintProvider {
  return {
    id: voiceprintProviderId(id),
    label: id.toUpperCase(),
    enroll: () => Promise.reject(new Error('not enrolled')),
    match: () => Promise.reject(new Error('not matched')),
  }
}

async function mount(): Promise<Context> {
  const ctx = new Context()
  await ctx.plugin(VoiceprintRegistry)
  return ctx
}

describe('VoiceprintRegistry', () => {
  it('registers, lists in registration order, and resolves by id', async () => {
    const ctx = await mount()
    ctx.voiceprint.register(provider('camplusplus'))
    ctx.voiceprint.register(provider('other'))
    expect(ctx.voiceprint.list()).toEqual([{ id: 'camplusplus', label: 'CAMPLUSPLUS' }, { id: 'other', label: 'OTHER' }])
    expect(ctx.voiceprint.get(voiceprintProviderId('other')).label).toBe('OTHER')
  })

  it('refuses a duplicate id and names the available providers on a miss', async () => {
    const ctx = await mount()
    ctx.voiceprint.register(provider('camplusplus'))
    expect(() => ctx.voiceprint.register(provider('camplusplus'))).toThrow('already registered')
    expect(() => ctx.voiceprint.get(voiceprintProviderId('nope'))).toThrow('available: camplusplus')
    const empty = await mount()
    expect(() => empty.voiceprint.get(voiceprintProviderId('nope'))).toThrow('available: (none)')
  })

  it('removes a provider through its disposer and with its registering fiber', async () => {
    const ctx = await mount()
    const dispose = ctx.voiceprint.register(provider('camplusplus'))
    dispose()
    expect(ctx.voiceprint.list()).toEqual([])
    const fork = await ctx.plugin({ inject: ['voiceprint'], apply: (scope: Context) => { scope.voiceprint.register(provider('other')) } })
    expect(ctx.voiceprint.list()).toEqual([{ id: 'other', label: 'OTHER' }])
    await fork.dispose()
    expect(ctx.voiceprint.list()).toEqual([])
  })

  it('brands only lowercase identifiers', () => {
    expect(voiceprintProviderId('camplusplus')).toBe('camplusplus')
    expect(() => voiceprintProviderId('Cam Plus Plus')).toThrow('lowercase identifier')
  })
})
