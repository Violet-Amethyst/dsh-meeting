import type { Context } from '@deepseek-ai/cordis'
import { asrProviderId, resolveAsrApiKey, type AsrProvider } from '@deepseek-ai/dsh-asr'
import { cloudSpeech, validCloudSpeechField, type CloudSpeechId } from './catalog.ts'
import { record, string } from './common.ts'
import { fileBailian, openBailian } from './bailian.ts'
import { fileDoubao, openDoubao } from './doubao.ts'
import { fileTencent, openTencent } from './tencent.ts'
import { fileYoudao, openYoudao } from './youdao.ts'
import { cloudLanguages } from './languages.ts'

export const name = 'asr-cloud'
export const inject = ['asr']

function provider<Keys>(ctx: Context, id: CloudSpeechId,
  open: (request: Parameters<AsrProvider['open']>[0], keys: Keys) => ReturnType<AsrProvider['open']>,
  file: (request: Parameters<NonNullable<AsrProvider['transcribeFile']>>[0], keys: Keys) => ReturnType<NonNullable<AsrProvider['transcribeFile']>>,
  parse: (raw: string) => Keys,
): void {
  const spec = cloudSpeech[id]
  const resolve = async () => parse(await resolveAsrApiKey(ctx, spec.label, spec.ref))
  ctx.asr.register({
    id: asrProviderId(id), label: spec.label, fileLabel: spec.fileLabel, credentialRef: spec.ref,
    ...cloudLanguages[id],
    open: async request => open(request, await resolve()),
    transcribeFile: async request => file(request, await resolve()),
  })
}

function fields(id: Exclude<CloudSpeechId, 'doubao'>, raw: string) {
  let value: Record<string, unknown>
  try { value = record(JSON.parse(raw)) }
  catch { throw new Error(`${cloudSpeech[id].label}: invalid stored speech credentials`) }
  return (field: string): string => {
    const key = string(value[field]).trim()
    if (!validCloudSpeechField(id, field, key)) throw new Error(`${cloudSpeech[id].label}: missing or invalid ${field}`)
    return key
  }
}

export function apply(ctx: Context): void {
  provider(ctx, 'youdao', openYoudao, fileYoudao, raw => {
    const get = fields('youdao', raw)
    return { appId: get('appId'), appSecret: get('appSecret') }
  })
  provider(ctx, 'bailian', openBailian, fileBailian, raw => {
    const get = fields('bailian', raw)
    return { workspaceId: get('workspaceId'), apiKey: get('apiKey') }
  })
  provider(ctx, 'tencent', openTencent, fileTencent, raw => {
    const get = fields('tencent', raw)
    return { appId: get('appId'), secretId: get('secretId'), secretKey: get('secretKey') }
  })
  provider(ctx, 'doubao', openDoubao, fileDoubao, key => {
    if (!validCloudSpeechField('doubao', 'apiKey', key)) throw new Error('Doubao: invalid API key')
    return key
  })
}
