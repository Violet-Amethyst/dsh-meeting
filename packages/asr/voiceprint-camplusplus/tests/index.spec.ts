import { describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import VoiceprintRegistry from '@deepseek-ai/dsh-voiceprint'
import { CAMPLUSPLUS_PROVIDER_ID, Config, apply, inject, name } from '@deepseek-ai/dsh-voiceprint-camplusplus'

async function mount(): Promise<Context> {
  const ctx = new Context()
  await ctx.plugin(VoiceprintRegistry)
  return ctx
}

describe('voiceprint-camplusplus plugin', () => {
  it('defaults every Config field, including the first-party model URL', () => {
    const config = Config({} as unknown as Config)
    expect(config.modelPath).toBe('')
    expect(config.modelUrl).toBe('https://github.com/k2-fsa/sherpa-onnx/releases/download/speaker-recongition-models/3dspeaker_speech_campplus_sv_zh_en_16k-common_advanced.onnx')
    expect(config.numThreads).toBe(1)
    expect(config.matchThreshold).toBe(0.6)
  })

  it('registers itself on ctx.voiceprint under its provider id and label', async () => {
    const ctx = await mount()
    const config = Config({} as unknown as Config)
    await ctx.plugin({ name, inject, apply }, config)
    expect(ctx.voiceprint.list()).toEqual([{ id: CAMPLUSPLUS_PROVIDER_ID, label: 'CAM++ (3D-Speaker, local)' }])
  })
})
