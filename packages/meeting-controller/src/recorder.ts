/**
 * Meeting audio on disk. While a meeting records, each channel appends raw PCM16 to its own
 * hidden part file; stopping mixes the parts into one mono 16 kHz WAV. The store also owns the
 * per-meeting directories that new meeting Sessions use as their working directory.
 */
import { createWriteStream, type WriteStream } from 'node:fs'
import { mkdir, open, readFile, readdir, rename, rm, stat, writeFile, type FileHandle } from 'node:fs/promises'
import { isAbsolute, join, relative, sep } from 'node:path'
import { finished } from 'node:stream/promises'
import type { MeetingId, MeetingSource } from './types.ts'

/** Mono 16 kHz signed 16-bit PCM: 32 bytes per millisecond. */
export const BYTES_PER_MS = 32
/** Size of the canonical PCM WAV header written before the samples. */
export const WAV_HEADER_BYTES = 44
const SAMPLE_RATE = 16_000
const MIX_WINDOW_BYTES = 1 << 20
const SAFE_SEGMENT = /^[A-Za-z0-9._-]{1,128}$/u
const RAW_PART = /^\.(.+)\.(mic|others)\.(\d+)\.pcm$/u
const RECORDING = /^\d{4}-\d{2}-\d{2}-\d{6}-(.+)\.wav$/u

/**
 * Whether an id can be used as one path segment without escaping: harness Session and meeting ids always can.
 * @param value - untrusted id.
 * @returns `false` for separators, traversal tokens, and anything outside `[A-Za-z0-9._-]`.
 */
export function isSafeSegment(value: string): boolean {
  return SAFE_SEGMENT.test(value) && value !== '.' && value !== '..'
}

/**
 * Canonical 44-byte header of a mono 16 kHz 16-bit PCM WAV. RIFF sizes are 32-bit, so one file holds at most about 37 hours.
 * @param dataBytes - sample bytes that follow the header.
 * @returns the header bytes.
 */
export function wavHeader(dataBytes: number): Buffer {
  const header = Buffer.alloc(WAV_HEADER_BYTES)
  header.write('RIFF', 0, 'ascii')
  header.writeUInt32LE(36 + dataBytes, 4)
  header.write('WAVE', 8, 'ascii')
  header.write('fmt ', 12, 'ascii')
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(1, 22)
  header.writeUInt32LE(SAMPLE_RATE, 24)
  header.writeUInt32LE(SAMPLE_RATE * 2, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36, 'ascii')
  header.writeUInt32LE(dataBytes, 40)
  return header
}

const pad = (value: number, width = 2): string => String(value).padStart(width, '0')

/**
 * Host-local date-time stamp used in directory and file names.
 * @param date - instant to format.
 * @param seconds - whether to append seconds.
 * @returns `YYYY-MM-DD-HHmm` or `YYYY-MM-DD-HHmmss`.
 */
export function localStamp(date: Date, seconds: boolean): string {
  const day = `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  const time = `${pad(date.getHours())}${pad(date.getMinutes())}${seconds ? pad(date.getSeconds()) : ''}`
  return `${day}-${time}`
}

/**
 * File name of one finished recording.
 * @param startedAt - the recording's `meeting/start` time, epoch milliseconds.
 * @param meetingId - the recording's identity.
 * @returns `<YYYY-MM-DD-HHmmss>-<meetingId>.wav`.
 */
export function recordingFileName(startedAt: number, meetingId: MeetingId): string {
  return `${localStamp(new Date(startedAt), true)}-${meetingId}.wav`
}

/** One finished recording file of a Session. */
export interface StoredRecording {
  readonly meetingId: MeetingId
  readonly path: string
  readonly fileName: string
  readonly bytes: number
}

function isMissing(error: unknown): boolean {
  return (error as { code?: string } | undefined)?.code === 'ENOENT'
}

/**
 * Mix every raw part of one recording into its WAV, then delete the parts. Each part is placed at
 * its first-frame offset and samples that overlap are summed with 16-bit saturation.
 * @param dir - recordings directory holding the parts.
 * @param meetingId - the recording to finish.
 * @param startedAt - the recording's start time, for the file name.
 * @returns the WAV path, or `undefined` when no audio arrived.
 */
export async function mixRecording(dir: string, meetingId: MeetingId, startedAt: number): Promise<string | undefined> {
  const parts = await rawParts(dir, meetingId)
  if (parts.length === 0) return undefined
  const total = Math.max(...parts.map(part => part.offset + part.bytes))
  const target = join(dir, recordingFileName(startedAt, meetingId))
  const partial = `${target}.partial`
  // The WAV begins at the first captured frame, the same zero as provider segment times.
  await writeMixed(parts, Math.min(...parts.map(part => part.offset)), total, partial)
  await rename(partial, target)
  await Promise.all(parts.map(part => rm(part.path, { force: true })))
  return target
}

interface RawPart { readonly path: string; readonly offset: number; readonly bytes: number }

async function rawParts(dir: string, meetingId: MeetingId): Promise<RawPart[]> {
  const parts: RawPart[] = []
  for (const name of await readdir(dir)) {
    const match = RAW_PART.exec(name)
    if (match?.[1] !== meetingId) continue
    const path = join(dir, name)
    const { size } = await stat(path)
    parts.push({ path, offset: Number(match[3]) * BYTES_PER_MS, bytes: size - (size % 2) })
  }
  return parts
}

/** Write the mix of every part between two byte positions of the recording's timeline as one WAV. */
async function writeMixed(parts: readonly RawPart[], from: number, to: number, target: string): Promise<void> {
  const handles: FileHandle[] = []
  const out = await open(target, 'w')
  try {
    for (const part of parts) handles.push(await open(part.path, 'r'))
    await out.write(wavHeader(to - from), 0, WAV_HEADER_BYTES, 0)
    for (let start = from; start < to; start += MIX_WINDOW_BYTES) {
      const end = Math.min(to, start + MIX_WINDOW_BYTES)
      const sums = new Int32Array((end - start) / 2)
      for (const [index, part] of parts.entries()) {
        const lo = Math.max(start, part.offset)
        const hi = Math.min(end, part.offset + part.bytes)
        if (lo >= hi) continue
        const chunk = Buffer.alloc(hi - lo)
        await (handles[index] as FileHandle).read(chunk, 0, chunk.length, lo - part.offset)
        const base = (lo - start) / 2
        for (let sample = 0; sample < chunk.length / 2; sample += 1) {
          sums[base + sample] = (sums[base + sample] as number) + chunk.readInt16LE(sample * 2)
        }
      }
      const mixed = Buffer.alloc(end - start)
      for (let sample = 0; sample < sums.length; sample += 1) {
        mixed.writeInt16LE(Math.max(-32_768, Math.min(32_767, sums[sample] as number)), sample * 2)
      }
      await out.write(mixed, 0, mixed.length, WAV_HEADER_BYTES + (start - from))
    }
  } finally {
    await Promise.all([out, ...handles].map(handle => handle.close()))
  }
}

/**
 * Cut one time window out of a recording that is still running, without ending it.
 * @param dir - recordings directory holding the raw parts.
 * @param meetingId - the recording.
 * @param fromMs - window start, in milliseconds after the first captured frame (the zero of provider segment times).
 * @param toMs - requested window end, same zero; clamped to the audio written so far.
 * @param target - WAV path to write.
 * @returns the window's start and end in milliseconds, or `undefined` when no audio lies in the window.
 */
export async function extractWindow(
  dir: string, meetingId: MeetingId, fromMs: number, toMs: number, target: string,
): Promise<{ readonly fromMs: number; readonly toMs: number } | undefined> {
  const parts = await rawParts(dir, meetingId)
  if (parts.length === 0) return undefined
  const origin = Math.min(...parts.map(part => part.offset))
  const written = Math.max(...parts.map(part => part.offset + part.bytes))
  const from = Math.max(0, Math.round(fromMs)) * BYTES_PER_MS + origin
  const to = Math.min(written, Math.round(toMs) * BYTES_PER_MS + origin)
  if (to - from < BYTES_PER_MS * 1000) return undefined
  await writeMixed(parts, from, to, target)
  return { fromMs: (from - origin) / BYTES_PER_MS, toMs: (to - origin) / BYTES_PER_MS }
}

/**
 * Resolve an HTTP `Range` header against a file of known size. Only a single byte range is honoured, as media elements send.
 * @param header - the request's `Range` value, if any.
 * @param size - file size in bytes.
 * @returns inclusive byte positions, `undefined` to serve the whole file, or `'unsatisfiable'` for a range outside the file.
 */
export function parseByteRange(header: string | null, size: number): { readonly start: number; readonly end: number } | 'unsatisfiable' | undefined {
  const match = header === null ? null : /^bytes=(\d*)-(\d*)$/u.exec(header.trim())
  if (match === null) return undefined
  const [, first = '', last = ''] = match
  if (first === '' && last === '') return undefined
  if (first === '') {
    const length = Number(last)
    return length === 0 || size === 0 ? 'unsatisfiable' : { start: Math.max(0, size - length), end: size - 1 }
  }
  const start = Number(first)
  if (start >= size) return 'unsatisfiable'
  const end = last === '' ? size - 1 : Math.min(Number(last), size - 1)
  return end < start ? 'unsatisfiable' : { start, end }
}

/** Captures one recording's channels while it runs and turns them into one WAV when it stops. */
export class MeetingRecorder {
  private readonly parts = new Map<MeetingSource, WriteStream>()
  private readonly origin: number
  private failure: Error | undefined
  private finalizing = false

  /**
   * @param dir - prepared recordings directory.
   * @param meetingId - the recording's identity.
   * @param startedAt - the recording's `meeting/start` time, used only to name the WAV.
   * @param now - clock for first-frame offsets, measured from construction; tests supply a fake.
   */
  constructor(
    readonly dir: string,
    readonly meetingId: MeetingId,
    private readonly startedAt: number,
    private readonly now: () => number = Date.now,
  ) {
    this.origin = now()
  }

  /**
   * Append one frame to its channel's part file; the first frame fixes that channel's offset. Frames after `finalize` are ignored.
   * @param source - which channel produced the frame.
   * @param pcm16 - mono 16 kHz PCM16 samples.
   */
  write(source: MeetingSource, pcm16: Uint8Array): void {
    if (this.finalizing) return
    let part = this.parts.get(source)
    if (part === undefined) {
      const offsetMs = Math.max(0, Math.round(this.now() - this.origin))
      part = createWriteStream(join(this.dir, `.${this.meetingId}.${source}.${String(offsetMs)}.pcm`))
      part.on('error', (error) => { this.failure ??= error })
      this.parts.set(source, part)
    }
    part.write(pcm16)
  }

  /**
   * Close the part files and mix them into the recording's WAV.
   * @returns the WAV path, or `undefined` when no audio arrived.
   * @throws when a part could not be written or the mix failed; the parts stay on disk for recovery.
   */
  async finalize(): Promise<string | undefined> {
    this.finalizing = true
    await Promise.allSettled([...this.parts.values()].map(async (part) => { part.end(); await finished(part) }))
    if (this.failure !== undefined) throw this.failure
    return await mixRecording(this.dir, this.meetingId, this.startedAt)
  }
}

/** Meeting directories and each Session's recordings directory under one root. */
export class RecordingStore {
  /** @param root - absolute directory owning every meeting directory, e.g. `~/.dsh/meetings`. */
  constructor(readonly root: string) {}

  /**
   * Create a fresh directory for a new meeting Session, named by Host-local time.
   * @param now - the meeting's creation time.
   * @returns the absolute directory; a name already taken gains `-2`, `-3`, ….
   */
  async createMeetingDirectory(now: Date): Promise<string> {
    await mkdir(this.root, { recursive: true })
    const base = localStamp(now, false)
    for (let attempt = 1; ; attempt += 1) {
      const path = join(this.root, attempt === 1 ? base : `${base}-${String(attempt)}`)
      try {
        await mkdir(path)
        return path
      } catch (error) {
        if ((error as { code?: string }).code !== 'EEXIST') throw error
      }
    }
  }

  /**
   * Choose and create a Session's recordings directory, and record it in the index the download route reads.
   * @param sessionId - the recording Session.
   * @param cwd - the Session's working directory; one inside the root keeps its recordings beside it.
   * @returns the recordings directory: `<cwd>/recordings`, or `<root>/other/<sessionId>/recordings` for any
   * other Session, so audio never lands in a code workspace.
   * @throws when the Session id cannot be a path segment.
   */
  async prepare(sessionId: string, cwd: string | undefined): Promise<string> {
    if (!isSafeSegment(sessionId)) throw new Error(`Session id "${sessionId}" cannot name a recordings directory`)
    const dir = cwd !== undefined && this.contains(cwd) ? join(cwd, 'recordings') : join(this.root, 'other', sessionId, 'recordings')
    await mkdir(dir, { recursive: true })
    await mkdir(join(this.root, '.sessions'), { recursive: true })
    await writeFile(this.indexPath(sessionId), dir)
    return dir
  }

  /**
   * @param sessionId - untrusted Session id.
   * @returns the Session's recordings directory, or `undefined` when it never recorded or the index points outside the root.
   */
  async directoryOf(sessionId: string): Promise<string | undefined> {
    if (!isSafeSegment(sessionId)) return undefined
    try {
      const dir = (await readFile(this.indexPath(sessionId), 'utf8')).trim()
      return this.contains(dir) ? dir : undefined
    } catch (error) {
      if (isMissing(error)) return undefined
      throw error
    }
  }

  /**
   * @param sessionId - untrusted Session id.
   * @returns the Session's finished recordings, in file-name (start time) order.
   */
  async list(sessionId: string): Promise<StoredRecording[]> {
    const dir = await this.directoryOf(sessionId)
    if (dir === undefined) return []
    let names: string[]
    try {
      names = await readdir(dir)
    } catch (error) {
      if (isMissing(error)) return []
      throw error
    }
    const recordings: StoredRecording[] = []
    for (const fileName of names.sort()) {
      const match = RECORDING.exec(fileName)
      if (match === null) continue
      const path = join(dir, fileName)
      recordings.push({ meetingId: match[1] as MeetingId, path, fileName, bytes: (await stat(path)).size })
    }
    return recordings
  }

  /**
   * @param sessionId - untrusted Session id.
   * @param meetingId - untrusted recording id.
   * @returns the recording, or `undefined` when either id is unsafe or no finished file exists.
   */
  async find(sessionId: string, meetingId: string): Promise<StoredRecording | undefined> {
    if (!isSafeSegment(meetingId)) return undefined
    return (await this.list(sessionId)).find(recording => recording.meetingId === meetingId)
  }

  private indexPath(sessionId: string): string {
    return join(this.root, '.sessions', `${sessionId}.path`)
  }

  private contains(path: string): boolean {
    const rel = relative(this.root, path)
    return rel !== '' && rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel)
  }
}
