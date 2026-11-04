/** Shared timeout fields validate positive integers and carry each provider's defaults. */
import { describe, expect, it } from 'vitest'
import z from '@deepseek-ai/schemastery'
import { asrTimeoutFields } from '../src/config.ts'

describe('asrTimeoutFields', () => {
  it('applies the given defaults and rejects non-positive or fractional bounds', () => {
    const schema = z.object(asrTimeoutFields({ connectTimeoutMs: 10_000, endTimeoutMs: 8_000 }))
    expect(schema({})).toEqual({ connectTimeoutMs: 10_000, endTimeoutMs: 8_000 })
    expect(schema({ connectTimeoutMs: 1, endTimeoutMs: 2 })).toEqual({ connectTimeoutMs: 1, endTimeoutMs: 2 })
    expect(() => schema({ connectTimeoutMs: 0 })).toThrow()
    expect(() => schema({ endTimeoutMs: 1.5 })).toThrow()
  })
})
