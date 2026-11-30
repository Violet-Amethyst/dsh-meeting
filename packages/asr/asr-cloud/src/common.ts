import { open } from 'node:fs/promises'
import { openAsBlob } from 'node:fs'
import { AsrTransportError, openAsrWebSocket, type AsrOpenRequest, type AsrSegment, type AsrWebSocketOptions, type AsrWireEvent } from '@deepseek-ai/dsh-asr'
import { BYTES_PER_MS, WAV_HEADER_BYTES, wavHeader } from '../../asr/src/wav.ts'

type JsonRecord = Record<string, unknown>
export const record = (value: unknown): JsonRecord =>
  typeof value === 'object' && value !== null ? value as JsonRecord : {}
export const list = (value: unknown): unknown[] => Array.isArray(value) ? value : []
export const string = (value: unknown): string => typeof value === 'string' ? value : ''
export const ms = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.round(value) : undefined
export const secondsNow = (): number => Math.floor(Date.now() / 1000)

export function segment(text: unknown, start: unknown, end: unknown, final = true, speaker?: unknown): AsrSegment[] {
  const words = string(text).trim()
  if (!words) return []
  const startMs = ms(start) ?? 0
  const endMs = Math.max(startMs, ms(end) ?? startMs)
  const label = typeof speaker === 'number' ? String(speaker) : string(speaker)
  return [{ text: words, startMs, endMs, final, ...label ? { speaker: label } : {} }]
}

export const segments = (value: readonly AsrSegment[]): AsrWireEvent[] => value.map(item => ({ kind: 'segment', segment: item }))
export const failure = (vendor: string, code: unknown): AsrWireEvent[] => [{
  kind: 'error', message: `${vendor} rejected the stream${codeText(code)}`,
}]
export function codeText(code: unknown): string {
  return typeof code === 'number' || typeof code === 'string' && /^[a-z0-9_.-]{1,60}$/iu.test(code) ? ` (${code})` : ''
}

export const connect = (request: AsrOpenRequest, options: Omit<AsrWebSocketOptions, 'signal' | 'connectTimeoutMs' | 'endTimeoutMs'>) =>
  openAsrWebSocket({ ...options, signal: request.signal, connectTimeoutMs: 12_000, endTimeoutMs: 12_000 })

export async function post(vendor: string, url: string, init: RequestInit): Promise<Response> {
  const response = await fetch(url, { ...init, method: 'POST', redirect: 'error' })
  if (!response.ok) {
    await response.body?.cancel()
    throw new AsrTransportError('protocol', `${vendor} returned HTTP ${response.status}`)
  }
  return response
}

/** Yield bounded WAV files from DSH's canonical PCM recording, preserving their timeline offsets. */
export async function* wavChunks(path: string, limitMs: number, signal: AbortSignal) {
  const file = await open(path, 'r')
  try {
    const { size } = await file.stat()
    const header = Buffer.alloc(WAV_HEADER_BYTES)
    const { bytesRead } = await file.read(header, 0, WAV_HEADER_BYTES, 0)
    if (bytesRead !== WAV_HEADER_BYTES || header.toString('ascii', 0, 4) !== 'RIFF' ||
      header.toString('ascii', 8, 16) !== 'WAVEfmt ' || header.toString('ascii', 36, 40) !== 'data' ||
      header.readUInt16LE(20) !== 1 || header.readUInt16LE(22) !== 1 || header.readUInt32LE(24) !== 16000 ||
      header.readUInt16LE(34) !== 16 || header.readUInt32LE(40) !== size - WAV_HEADER_BYTES || size % 2 !== 0) {
      throw new Error('Invalid meeting WAV recording')
    }
    const wav = await openAsBlob(path, { type: 'audio/wav' })
    const maxBytes = limitMs * BYTES_PER_MS
    for (let offset = WAV_HEADER_BYTES; offset < size; offset += maxBytes) {
      signal.throwIfAborted()
      const end = Math.min(size, offset + maxBytes)
      const dataBytes = end - offset
      yield { wav: new Blob([wavHeader(dataBytes), wav.slice(offset, end)], { type: 'audio/wav' }),
        offsetMs: (offset - WAV_HEADER_BYTES) / BYTES_PER_MS, durationMs: dataBytes / BYTES_PER_MS }
    }
  } finally {
    await file.close()
  }
}

/** Shift chunk-local timestamps onto the recording's timeline. */
export function offsetSegments(values: readonly AsrSegment[], offsetMs: number): AsrSegment[] {
  return values.map(value => ({ ...value, startMs: value.startMs + offsetMs, endMs: value.endMs + offsetMs }))
}
