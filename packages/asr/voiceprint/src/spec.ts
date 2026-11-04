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

/** Key of the single self-profile record; this domain enrolls exactly one speaker (the harness's own user). */
export const VOICEPRINT_SELF_KEY = 'self'

/**
 * The voiceprint domain spec: one `profile` table holding the single
 * enrolled record at {@link VOICEPRINT_SELF_KEY}. Opened through
 * `ctx.storageDomain.open`; the spec object is the single source of the
 * domain's identity, version, and schema.
 */
export const voiceprintDomainSpec = defineDomain({
  name: 'voiceprint',
  version: 1,
  tables: { profile: domainTable<typeof VOICEPRINT_SELF_KEY, VoiceprintProfileRecord>(voiceprintProfileRecord) },
})
