import { createHmac, randomInt, randomUUID } from 'node:crypto'
import { distinctKeyterms, type AsrFileRequest, type AsrOpenRequest, type AsrSegment, type AsrWireEvent } from '@deepseek-ai/dsh-asr'
import { codeText, connect, failure, list, offsetSegments, post, record, secondsNow, segment, segments, wavChunks } from './common.ts'
import { tencentEngines } from './languages.ts'

export interface TencentCredentials { appId: string; secretId: string; secretKey: string }

const host = 'asr.cloud.tencent.com'
function model(language?: string): string {
  if (language === undefined) return '16k_zh_en'
  const engine = tencentEngines.get(language)
  if (engine === undefined) throw new Error(`Tencent Cloud does not support the requested language "${language}"`)
  return engine
}

function hotwords(vocabulary: readonly string[] = []) {
  return distinctKeyterms(vocabulary, 128)
    .filter(term => /^[\p{Script=Han}]{1,10}$/u.test(term) || /^[a-z0-9]{1,30}$/iu.test(term))
    .map(term => `${term}|5`).join(',')
}

function query(fields: Record<string, string>, target: string, secret: string) {
  const values = Object.entries(fields).sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0)
  const canonical = values.map(([key, value]) => `${key}=${value}`).join('&')
  const signature = createHmac('sha1', secret).update(`${target}?${canonical}`).digest('base64')
  return { params: new URLSearchParams(values), signature }
}

export function tencentWebSocketUrl(request: AsrOpenRequest, keys: TencentCredentials) {
  const path = `/asr/v2/${keys.appId}`
  const now = secondsNow()
  const engine = model(request.language)
  const hotword_list = engine === '16k_zh' || engine === '16k_en' || engine === '16k_zh_en' ? hotwords(request.vocabulary) : ''
  const { params, signature } = query({
    engine_model_type: engine, expired: String(now + 3600), needvad: '1',
    nonce: String(randomInt(1, 1_000_000_000)), secretid: keys.secretId, timestamp: String(now),
    voice_format: '1', voice_id: randomUUID(), ...hotword_list ? { hotword_list } : {},
  }, host + path, keys.secretKey)
  params.set('signature', signature)
  return `wss://${host}${path}?${params.toString()}`
}

export function decodeTencent(value: unknown): AsrWireEvent[] {
  const message = record(value)
  if (message.code !== 0) return failure('Tencent Cloud', message.code)
  if (message.final === 1) return [{ kind: 'finished' }]
  if (message.result === undefined) return [{ kind: 'ready' }]
  const line = record(message.result)
  return segments(segment(line.voice_text_str, line.start_time, line.end_time, line.slice_type === 2))
}

export function openTencent(request: AsrOpenRequest, keys: TencentCredentials) {
  return connect(request, { url: tencentWebSocketUrl(request, keys), protocol: {
    readyOnOpen: false, farewell: '{"type":"end"}', decode: decodeTencent,
  } })
}

export async function fileTencent(request: AsrFileRequest, keys: TencentCredentials) {
  const result: AsrSegment[] = []
  const engine_type = model(request.language)
  const diarize = request.diarize && engine_type === '16k_zh'
  const path = `/asr/flash/v1/${keys.appId}`
  const hotword_list = engine_type === '16k_zh' || engine_type === '16k_en' || engine_type === '16k_zh_en' ? hotwords(request.vocabulary) : ''
  for await (const { wav, offsetMs } of wavChunks(request.path, 45 * 60_000, request.signal)) {
    const { params, signature } = query({
      engine_type, voice_format: 'wav', secretid: keys.secretId, timestamp: String(secondsNow()),
      first_channel_only: '1', speaker_diarization: diarize ? '1' : '0', ...hotword_list ? { hotword_list } : {},
    }, `POST${host}${path}`, keys.secretKey)
    const response = await post('Tencent Cloud', `https://${host}${path}?${params.toString()}`, {
      headers: { Authorization: signature, 'Content-Type': 'application/octet-stream' }, body: wav,
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(300_000)]),
    })
    const data = record(await response.json())
    if (data.code !== 0) throw new Error(`Tencent Cloud recording recognition failed${codeText(data.code)}`)
    const values = list(data.flash_result).flatMap(raw => list(record(raw).sentence_list).flatMap(value => {
      const line = record(value)
      return segment(line.text, line.start_time, line.end_time, true, diarize ? line.speaker_id : undefined)
    }))
    result.push(...offsetSegments(values, offsetMs))
  }
  return result
}
