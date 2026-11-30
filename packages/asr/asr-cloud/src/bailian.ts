import { randomUUID } from 'node:crypto'
import type { AsrFileRequest, AsrOpenRequest, AsrSegment, AsrWireEvent } from '@deepseek-ai/dsh-asr'
import { codeText, connect, failure, offsetSegments, post, record, segment, segments, wavChunks } from './common.ts'

export interface BailianCredentials { apiKey: string; workspaceId: string }

const host = (workspace: string) => `${workspace}.cn-beijing.maas.aliyuncs.com`

export function decodeBailian(value: unknown): AsrWireEvent[] {
  const message = record(value)
  const header = record(message.header)
  switch (header.event) {
    case 'task-started': return [{ kind: 'ready' }]
    case 'task-finished': return [{ kind: 'finished' }]
    case 'task-failed': return failure('Bailian', header.error_code)
    case 'result-generated': {
      const sentence = record(record(record(message.payload).output).sentence)
      if (sentence.heartbeat === true) return []
      return segments(segment(sentence.text, sentence.begin_time, sentence.end_time, sentence.sentence_end === true))
    }
    default: return []
  }
}

export function openBailian(request: AsrOpenRequest, { apiKey, workspaceId }: BailianCredentials) {
  const task_id = randomUUID().replaceAll('-', '')
  return connect(request, {
    url: `wss://${host(workspaceId)}/api-ws/v1/inference`,
    headers: { Authorization: `Bearer ${apiKey}` },
    protocol: {
      readyOnOpen: false, decode: decodeBailian,
      hello: JSON.stringify({
        header: { action: 'run-task', task_id, streaming: 'duplex' },
        payload: { task_group: 'audio', task: 'asr', function: 'recognition', model: 'fun-asr-realtime', input: {},
          parameters: { sample_rate: 16000, format: 'pcm', ...request.language ? { language_hints: [request.language] } : {} },
        },
      }),
      farewell: JSON.stringify({ header: { action: 'finish-task', task_id, streaming: 'duplex' }, payload: { input: {} } }),
    },
  })
}

/** The streaming response keeps each sentence's own timestamps instead of just returning the final text. */
export function decodeBailianFile(messages: readonly unknown[], durationMs: number): AsrSegment[] {
  const output: AsrSegment[] = []
  let fullText: unknown
  for (const value of messages) {
    const item = record(value)
    if (item.code) throw new Error(`Bailian recording recognition failed${codeText(item.code)}`)
    const result = record(item.output)
    fullText = result.text ?? fullText
    const sentence = record(result.sentence)
    if (sentence.sentence_end === true) output.push(...segment(sentence.text, sentence.begin_time, sentence.end_time))
  }
  return output.length > 0 ? output : segment(fullText, 0, durationMs)
}

export async function fileBailian(request: AsrFileRequest, { apiKey, workspaceId }: BailianCredentials) {
  const result: AsrSegment[] = []
  for await (const { wav, offsetMs, durationMs } of wavChunks(request.path, 120_000, request.signal)) {
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(180_000)])
    const data = `data:audio/wav;base64,${Buffer.from(await wav.arrayBuffer()).toString('base64')}`
    const response = await post('Bailian', `https://${host(workspaceId)}/api/v1/services/aigc/multimodal-generation/generation`, {
      signal, headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'X-DashScope-SSE': 'enable' },
      body: JSON.stringify({
        model: 'fun-asr-flash-2026-06-15',
        input: { messages: [{ role: 'user', content: [{ type: 'input_audio', input_audio: { data } }] }] },
        parameters: { format: 'wav', sample_rate: '16000', ...request.language ? { language_hints: [request.language] } : {} },
      }),
    })
    const isSse = response.headers.get('content-type')?.includes('text/event-stream')
    const events = isSse
      ? (await response.text()).split(/\r?\n/u).filter(line => line.startsWith('data:'))
          .map(line => line.slice(5).trim()).filter(line => line !== '' && line !== '[DONE]').map(line => JSON.parse(line) as unknown)
      : [await response.json()]
    result.push(...offsetSegments(decodeBailianFile(events, durationMs), offsetMs))
  }
  return result
}
