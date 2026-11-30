import { randomUUID } from 'node:crypto'
import type { AsrFileRequest, AsrOpenRequest, AsrSegment, AsrWireEvent } from '@deepseek-ai/dsh-asr'
import { codeText, connect, failure, list, ms, offsetSegments, post, record, segment, segments, string, wavChunks } from './common.ts'

export function doubaoDecoder() {
  const timings = new Map<string, { start: number | undefined; end: number | undefined }>()
  return (value: unknown): AsrWireEvent[] => {
    const message = record(value)
    const id = string(message.item_id)
    switch (message.type) {
      case 'session.created': return [{ kind: 'ready' }]
      case 'session.closed': return [{ kind: 'finished' }]
      case 'error': return failure('Doubao', record(message.error).code ?? message.code)
      case 'input_audio_buffer.speech_started':
        timings.set(id, { start: ms(message.audio_start_ms), end: undefined })
        return []
      case 'input_audio_buffer.speech_stopped':
        timings.set(id, { start: timings.get(id)?.start, end: ms(message.audio_end_ms) })
        return []
      case 'conversation.item.input_audio_transcription.partial':
      case 'conversation.item.input_audio_transcription.completed': {
        const final = message.type === 'conversation.item.input_audio_transcription.completed'
        const timing = timings.get(id)
        if (final) timings.delete(id)
        return segments(segment(final ? message.transcript : message.partial_transcript, timing?.start,
          timing?.end ?? record(message.usage).audio_duration_ms, final))
      }
      default: return []
    }
  }
}

export function openDoubao(request: AsrOpenRequest, apiKey: string) {
  return connect(request, {
    url: 'wss://openspeech.bytedance.com/api/v3/speech-to-text/realtime',
    headers: { 'X-Api-Key': apiKey, 'X-Api-Resource-Id': 'volc.seedasr.sauc.duration', 'X-Api-Connect-Id': randomUUID() },
    protocol: {
      readyOnOpen: false, decode: doubaoDecoder(),
      hello: JSON.stringify({ type: 'session.create', event_id: randomUUID(), session: { type: 'transcription',
        audio: { input: { format: { type: 'pcm', rate: 16000 }, transcription: { model: 'seed-asr-realtime-2.0', delay: 'high' },
          turn_detection: { type: 'server_vad', silence_duration_ms: 800 },
        } },
      } }),
      encodeAudio: pcm => JSON.stringify({ type: 'input_audio_buffer.append', event_id: randomUUID(), audio: Buffer.from(pcm).toString('base64') }),
      farewell: JSON.stringify({ type: 'session.close', event_id: randomUUID() }),
    },
  })
}

export async function fileDoubao(request: AsrFileRequest, apiKey: string) {
  const result: AsrSegment[] = []
  for await (const { wav, offsetMs, durationMs } of wavChunks(request.path, 10 * 60_000, request.signal)) {
    const data = Buffer.from(await wav.arrayBuffer()).toString('base64')
    const response = await post('Doubao', 'https://openspeech.bytedance.com/api/v3/auc/bigmodel/recognize/flash', {
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(300_000)]),
      headers: {
        'X-Api-Key': apiKey, 'X-Api-Resource-Id': 'volc.bigasr.auc_turbo', 'X-Api-Sequence': '-1',
        'X-Api-Request-Id': randomUUID(), 'Content-Type': 'application/json',
      },
      body: JSON.stringify({ user: { uid: 'dsh-meeting' }, audio: {
        data, ...request.language ? { language: request.language === 'zh' ? 'zh-CN' : 'en-US' } : {},
      }, request: { model_name: 'bigmodel', enable_speaker_info: request.diarize } }),
    })
    const code = response.headers.get('X-Api-Status-Code')
    if (code === '20000003' || code === '45000002') { await response.body?.cancel(); continue }
    if (code !== '20000000') {
      await response.body?.cancel()
      throw new Error(`Doubao recording recognition failed${codeText(code)}`)
    }
    const body = record(record(await response.json()).result)
    const values = list(body.utterances).flatMap(raw => {
      const item = record(raw)
      return segment(item.text, item.start_time, item.end_time, true,
        request.diarize ? record(item.additions).speaker : undefined)
    })
    result.push(...offsetSegments(values.length > 0 ? values : segment(body.text, 0, durationMs), offsetMs))
  }
  return result
}
