/** Extend the extracted generated face without editing its generated files. */
import { z } from 'zod'
import { usageKinds } from '../../packages/meeting-controller/src/usage-types.ts'
import { isSpeechLanguage } from '../../packages/asr/asr/src/languages.ts'

export function withTextTest(face: any): any {
  const key = face.descriptors ? 'descriptors' : 'invocations'
  const items = face[key]
  const seed = items.find((item: any) => item.method === 'saveAssistantNote')
  if (!seed) throw new Error('Meeting Note invocation is unavailable')
  const test = { ...seed, id: 'dsh-meeting-mode#meeting/testAssistantQuestion', method: 'testAssistantQuestion',
    parameters: [seed.parameters[0], { ...seed.parameters[1], codec: { mode: 'strict', typeSymbol: 'dsh-meeting-mode#meeting/testAssistantQuestion:text', create: () => z.string().min(1).max(4000) } }],
    result: { mode: 'strict', typeSymbol: 'dsh-meeting-mode#meeting/testAssistantQuestion:result', create: () => z.void() },
    sourceLocation: { file: 'packages/meeting-controller/src/index.ts', line: 345, column: 3 },
  }
  const refine = { ...seed, id: 'dsh-meeting-mode#meeting/refineMeeting', method: 'refineMeeting',
    parameters: [seed.parameters[0], { ...seed.parameters[1], codec: { mode: 'strict', typeSymbol: 'dsh-meeting-mode#meeting/refineMeeting:meetingId', create: () => z.union([z.string().min(1).max(128), z.object({ meetingId: z.string().min(1).max(128), provider: z.string().min(1).max(128).optional() })]) } }],
    result: { mode: 'strict', typeSymbol: 'dsh-meeting-mode#meeting/refineMeeting:result', create: () => z.void() },
    sourceLocation: { file: 'packages/meeting-controller/src/index.ts', line: 1, column: 3 },
  }
  const recordingMethods = ['deleteRecording', 'generateMeetingSummary'].map(method => ({
    ...seed, id: `dsh-meeting-mode#meeting/${method}`, method,
    parameters: [seed.parameters[0], { ...seed.parameters[1], name: 'meetingId', wire: 'meetingId',
      codec: { mode: 'strict', typeSymbol: `dsh-meeting-mode#meeting/${method}:meetingId`, create: () => z.string().min(1).max(128) } }],
    result: { mode: 'strict', typeSymbol: `dsh-meeting-mode#meeting/${method}:result`, create: () => z.void() },
  }))
  const language = z.string().refine(isSpeechLanguage)
  const extended = (item: any): any => {
    switch (item.method) {
      case 'followAssistant': return {
        ...item, result: { ...item.result, create: () => item.result.create().extend({ contextSources: z.number().optional(), replyPreferences: z.object({ maxSentences: z.number(), maxWords: z.number(), simpleLanguage: z.boolean(), tone: z.enum(['business', 'technical']), language: z.enum(['caller', 'English', 'Chinese']) }).optional() }) },
      }
      case 'environment': return {
        ...item, result: { ...item.result, create: () => item.result.create().extend({
          providers: z.array(z.object({
            id: z.string(), label: z.string(), fileLabel: z.string().optional(), credentialRef: z.string(),
            languages: z.array(language).readonly().optional(), fileLanguages: z.array(language).readonly().optional(),
          })).readonly(),
          refineProvider: z.string().optional(),
        }) },
      }
      case 'enrollVoice': return {
        ...item, parameters: item.parameters.map((parameter: any) => ({
          ...parameter, codec: { ...parameter.codec, create: () => parameter.codec.create().extend({ language: z.enum(['zh', 'en']).optional() }) },
        })),
      }
      case 'start': return {
        ...item, parameters: item.parameters.map((parameter: any, index: number) => index !== 1 ? parameter : {
          ...parameter, codec: { ...parameter.codec, create: () => parameter.codec.create().extend({
            language: language.optional(), refineProvider: z.string().min(1).max(128).nullable().optional(),
          }) },
        }),
      }
      default: return item
    }
  }
  const environment = items.find((item: any) => item.method === 'environment')
  const enroll = items.find((item: any) => item.method === 'enrollVoice')
  if (!environment || !enroll) throw new Error('Meeting environment or voice enrollment invocation is unavailable')
  const termSchema = z.object({ term: z.string(), heardAs: z.array(z.string()).readonly(), status: z.enum(['candidate', 'confirmed']), source: z.enum(['auto', 'user']), meetings: z.number(), updatedAt: z.string() })
  const usageTotal = z.object({
    usd: z.number().nonnegative(), cny: z.number().nonnegative(),
    calls: z.number().int().nonnegative(), unpriced: z.number().int().nonnegative(), pending: z.number().int().nonnegative(),
    inputTokens: z.number().nonnegative(), outputTokens: z.number().nonnegative(), audioMs: z.number().nonnegative(),
  })
  const usageBreakdown = z.array(usageTotal.extend({ kind: z.enum(usageKinds) }))
  const addedMethod = (method: string, line: number, parameter: (() => any) | undefined, result: () => any): any => ({
    ...(parameter === undefined ? environment : enroll), id: `dsh-meeting-mode#meeting/${method}`, method,
    parameters: parameter === undefined ? [] : [{ ...enroll.parameters[0], codec: { mode: 'strict', typeSymbol: `dsh-meeting-mode#meeting/${method}:request`, create: parameter } }],
    result: { mode: 'strict', typeSymbol: `dsh-meeting-mode#meeting/${method}:result`, create: result },
    sourceLocation: { file: 'packages/meeting-controller/src/index.ts', line, column: 3 },
  })
  const added = [
    addedMethod('listVocabulary', 2, undefined, () => z.array(termSchema).readonly()),
    addedMethod('saveVocabularyTerm', 3, () => z.object({ term: z.string().min(1).max(80), heardAs: z.array(z.string().max(80)).max(20).optional(), status: z.enum(['candidate', 'confirmed']) }), () => z.void()),
    addedMethod('deleteVocabularyTerm', 4, () => z.string().min(1).max(80), () => z.void()),
    addedMethod('deleteMeeting', 5, () => z.string().min(1).max(128), () => z.void()),
    addedMethod('deletedMeetings', 6, undefined, () => z.array(z.string()).readonly()),
    addedMethod('voiceprintStatus', 7, undefined, () => z.object({ legacy: z.boolean(), zh: z.boolean(), en: z.boolean() })),
    addedMethod('meetingUsage', 8, () => z.string().min(1).max(128).nullable(), () => z.object({
      current: usageTotal.nullable(), overall: usageTotal, breakdown: usageBreakdown, overallBreakdown: usageBreakdown, incomplete: z.boolean(),
    })),
  ]
  return { ...face, [key]: [...items.map(extended), test, refine, ...recordingMethods, ...added] }
}
