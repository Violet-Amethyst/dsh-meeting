/**
 * The voiceprint domain declaration: record schema and the `defineDomain`
 * spec the registry opens. The zod schema validates the shipped format at
 * the durability boundary.
 * @module @deepseek-ai/dsh-voiceprint/src/spec
 */

import { z } from 'zod'
import { defineDomain, domainTable } from '@deepseek-ai/dsh-storage-domain'
import type { VoiceprintProviderId } from './types.ts'

/** Provider id schema at the durable boundary; branding has no runtime representation. */
const voiceprintProviderId = z.string().transform(value => value as VoiceprintProviderId)

/**
 * Durable shape of the enrolled speaker profile. `embedding` is the opaque,
 * JSON-safe vector a provider's {@link VoiceprintProvider.enroll} returned;
 * `enrolledAt` is an ISO-8601 timestamp for surfacing "recorded on" in the UI.
 */
export const voiceprintProfileRecord = z.object({
  providerId: voiceprintProviderId,
  embedding: z.array(z.number()),
  enrolledAt: z.string(),
})

/** One stored voiceprint profile, inferred from {@link voiceprintProfileRecord}. */
export type VoiceprintProfileRecord = z.infer<typeof voiceprintProfileRecord>

/** Key used by earlier versions for a shared reference recording. */
export const VOICEPRINT_SELF_KEY = 'self'

/** All records belong to the same person. Each language can be replaced independently. */
export const VOICEPRINT_SAMPLE_KEYS = { legacy: VOICEPRINT_SELF_KEY, zh: 'self:zh', en: 'self:en' } as const
type VoiceprintSampleKey = typeof VOICEPRINT_SAMPLE_KEYS[keyof typeof VOICEPRINT_SAMPLE_KEYS]

/**
 * The records share the existing schema so older single-sample enrollment remains readable.
 */
export const voiceprintDomainSpec = defineDomain({
  name: 'voiceprint',
  version: 1,
  tables: { profile: domainTable<VoiceprintSampleKey, VoiceprintProfileRecord>(voiceprintProfileRecord) },
})
