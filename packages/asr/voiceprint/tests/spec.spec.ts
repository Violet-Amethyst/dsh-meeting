import { describe, expect, it } from 'vitest'
import { VOICEPRINT_SELF_KEY, voiceprintDomainSpec, voiceprintProfileRecord } from '@deepseek-ai/dsh-voiceprint'

describe('voiceprintDomainSpec', () => {
  it('declares one profile table keyed by the self slot', () => {
    expect(voiceprintDomainSpec.name).toBe('voiceprint')
    expect(voiceprintDomainSpec.version).toBe(1)
    expect(Object.keys(voiceprintDomainSpec.tables)).toEqual(['profile'])
    expect(VOICEPRINT_SELF_KEY).toBe('self')
  })

  it('validates and brands a stored record through the schema', () => {
    const parsed = voiceprintProfileRecord.parse({
      providerId: 'camplusplus',
      embedding: [0.1, -0.2, 0.3],
      enrolledAt: '2026-09-23T00:00:00.000Z',
    })
    expect(parsed).toEqual({
      providerId: 'camplusplus',
      embedding: [0.1, -0.2, 0.3],
      enrolledAt: '2026-09-23T00:00:00.000Z',
    })
  })

  it('rejects a record missing required fields', () => {
    expect(() => voiceprintProfileRecord.parse({ providerId: 'camplusplus', embedding: [0.1] })).toThrow()
  })
})
