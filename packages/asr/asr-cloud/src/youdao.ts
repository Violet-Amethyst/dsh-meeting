import { createHash, randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import { openAsBlob } from 'node:fs'
import { distinctKeyterms, type AsrFileRequest, type AsrOpenRequest, type AsrWireEvent } from '@deepseek-ai/dsh-asr'
import { wavHeader } from '../../asr/src/wav.ts'
import { codeText, connect, failure, list, post, record, secondsNow, segment, segments } from './common.ts'

export interface YoudaoCredentials { appId: string; appSecret: string }

function auth({ appId, appSecret }: YoudaoCredentials) {
  const salt = randomUUID()
  const curtime = String(secondsNow())
  return { appKey: appId, salt, curtime, sign: createHash('sha256').update(appId + salt + curtime + appSecret).digest('hex') }
}

export function decodeYoudao(value: unknown): AsrWireEvent[] {
  const message = record(value)
  if (message.errorCode !== '0' && message.errorCode !== 0) return failure('Youdao', message.errorCode)
  if (message.action === 'started') return [{ kind: 'ready' }]
  const events = list(message.result).flatMap(raw => {
    const line = record(record(raw).st)
    const words = list(line.ws)
    return segments(segment(line.sentence, line.bg, line.ed ?? record(words.at(-1)).we, line.partial === false, line.speaker ?? record(raw).speaker))
  })
  if (message.isEnd === true) events.push({ kind: 'finished' })
  return events
}

export function openYoudao(request: AsrOpenRequest, keys: YoudaoCredentials) {
  const url = new URL('wss://openapi.youdao.com/stream-audio/stream-asr')
  url.search = new URLSearchParams({ ...auth(keys),
    langType: request.language === 'zh' ? 'zh-CHS' : request.language ?? 'auto',
    speakerRequired: String(request.diarize), timestampRequired: 'true',
  }).toString()
  return connect(request, { url: url.href, protocol: {
    // A live stream cannot know its final byte count. The explicit end frame terminates it.
    readyOnOpen: false, audioHeader: wavHeader(0x7fff_ff00),
    farewell: Buffer.from('{"end":"true"}'), decode: decodeYoudao,
  } })
}

export async function fileYoudao(request: AsrFileRequest, keys: YoudaoCredentials) {
  const file = await openAsBlob(request.path, { type: 'audio/wav' })
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(900_000)])
  const sliceBytes = 8 * 1024 * 1024
  const sliceNum = Math.ceil(file.size / sliceBytes)
  const call = async (action: string, fields: Record<string, string>, part?: Blob) => {
    const data = { ...auth(keys), signType: 'v4', ...fields }
    let body: URLSearchParams | FormData = new URLSearchParams(data)
    if (part !== undefined) {
      const form = new FormData()
      for (const [key, value] of Object.entries(data)) form.append(key, value)
      form.append('file', part, 'meeting.wav')
      body = form
    }
    const response = record(await (await post('Youdao', `https://openapi.youdao.com/api/audio/${action}`, { body, signal })).json())
    if (response.errorCode !== '0' && response.errorCode !== 0) throw new Error(`Youdao recording ${action} failed${codeText(response.errorCode)}`)
    return response.result
  }
  const langType = request.language === 'zh' ? 'zh-CHS2' : request.language ?? 'auto-llm'
  const hotWords = distinctKeyterms(request.vocabulary ?? [], 100)
    .filter(term => /^[\p{Script=Han}]{1,20}$/u.test(term) || /^[a-z]$/iu.test(term)).map(term => `${term}|1`).join(',')
  const task = await call('prepare', {
    type: '1', sliceNum: String(sliceNum), name: 'meeting.wav', fileSize: String(file.size),
    langType, format: 'wav', needSpeakerId: request.diarize ? '1' : '0',
    ...langType === 'zh-CHS2' && hotWords ? { hotWords } : {},
  })
  if (typeof task !== 'string' || task === '') throw new Error('Youdao recording task ID missing')
  for (let index = 0; index < sliceNum; index += 1) {
    await call('upload', { q: task, sliceId: String(index + 1), type: '1' }, file.slice(index * sliceBytes, (index + 1) * sliceBytes))
  }
  await call('merge', { q: task })
  for (let interval = 2_000; ; interval = Math.min(interval * 2, 30_000)) {
    await delay(interval, undefined, { signal })
    const progress = record(list(await call('get_progress', { q: task }))[0])
    const status = String(progress.status ?? '')
    if (status === '9') break
    if (!['0', '1', '2', '3', '4', '5'].includes(status)) throw new Error(`Youdao recording failed${codeText(status)}`)
  }
  return list(await call('get_result', { q: task })).flatMap(raw => {
    const line = record(raw)
    if (line.partial === true) return []
    return segment(line.sentence, list(line.word_timestamps)[0], list(line.word_timestamps_eds).at(-1), true,
      request.diarize ? line.speaker : undefined)
  })
}
