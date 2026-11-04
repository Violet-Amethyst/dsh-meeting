/** Meeting audio on disk: WAV header, channel mixing with offsets and saturation, meeting directories, and the per-Session index. */
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { MeetingId } from '@deepseek-ai/dsh-api-meeting-controller'
import {
  MeetingRecorder, RecordingStore, WAV_HEADER_BYTES, isSafeSegment, localStamp, mixRecording, recordingFileName, wavHeader,
} from '../src/recorder.ts'

const dirs: string[] = []
afterEach(async () => { await Promise.all(dirs.splice(0).map(dir => rm(dir, { recursive: true, force: true }))) })

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-recorder-'))
  dirs.push(dir)
  return dir
}

const id = (value: string): MeetingId => value as MeetingId
const pcm = (...samples: number[]): Buffer => {
  const bytes = Buffer.alloc(samples.length * 2)
  samples.forEach((sample, index) => { bytes.writeInt16LE(sample, index * 2) })
  return bytes
}
const samplesOf = (wav: Buffer): number[] => {
  const out: number[] = []
  for (let offset = WAV_HEADER_BYTES; offset < wav.length; offset += 2) out.push(wav.readInt16LE(offset))
  return out
}
const START = new Date(2026, 8, 28, 14, 5, 9).getTime()

describe('WAV and naming helpers', () => {
  it('writes a mono 16 kHz 16-bit PCM header', () => {
    const header = wavHeader(100)
    expect(header.length).toBe(44)
    expect(header.toString('ascii', 0, 4)).toBe('RIFF')
    expect(header.readUInt32LE(4)).toBe(136)
    expect(header.toString('ascii', 8, 16)).toBe('WAVEfmt ')
    expect([
      header.readUInt16LE(20), header.readUInt16LE(22), header.readUInt32LE(24),
      header.readUInt32LE(28), header.readUInt16LE(32), header.readUInt16LE(34),
    ])
      .toEqual([1, 1, 16000, 32000, 2, 16])
    expect(header.toString('ascii', 36, 40)).toBe('data')
    expect(header.readUInt32LE(40)).toBe(100)
  })

  it('names directories and files by Host-local time', () => {
    expect(localStamp(new Date(START), false)).toBe('2026-09-28-1405')
    expect(localStamp(new Date(START), true)).toBe('2026-09-28-140509')
    expect(recordingFileName(START, id('m1'))).toBe('2026-09-28-140509-m1.wav')
  })

  it('accepts only plain path segments', () => {
    expect(isSafeSegment('session-1')).toBe(true)
    for (const unsafe of ['', '.', '..', '../x', 'a/b', 'a\\b', 'x'.repeat(129)]) expect(isSafeSegment(unsafe)).toBe(false)
  })
})

describe('MeetingRecorder', () => {
  it('mixes channels that start together, saturating overlapping samples', async () => {
    const dir = await tempDir()
    const recorder = new MeetingRecorder(dir, id('m1'), START, () => 0)
    recorder.write('mic', pcm(1000, 30000, -30000))
    recorder.write('others', pcm(2000, 10000, -10000))
    const path = await recorder.finalize()
    expect(path).toBe(join(dir, '2026-09-28-140509-m1.wav'))
    expect(samplesOf(await readFile(path as string))).toEqual([3000, 32767, -32768])
    expect(await readdir(dir)).toEqual(['2026-09-28-140509-m1.wav'])
  })

  it('places a channel that starts later at its first-frame offset, and ignores frames after finalize', async () => {
    const dir = await tempDir()
    let clock = 500
    const recorder = new MeetingRecorder(dir, id('m1'), START, () => clock)
    recorder.write('mic', pcm(100))
    recorder.write('mic', pcm(200))
    clock = 501
    recorder.write('others', pcm(50))
    const finishing = recorder.finalize()
    recorder.write('mic', pcm(9))
    const wav = await readFile(await finishing as string)
    expect(wav.readUInt32LE(40)).toBe(34)
    expect(samplesOf(wav)).toEqual([100, 200, ...Array<number>(14).fill(0), 50])
  })

  it('saves nothing when no audio arrived', async () => {
    const dir = await tempDir()
    await expect(new MeetingRecorder(dir, id('m1'), START).finalize()).resolves.toBeUndefined()
    expect(await readdir(dir)).toEqual([])
  })

  it('fails finalize when a part could not be written', async () => {
    const dir = await tempDir()
    const recorder = new MeetingRecorder(join(dir, 'missing'), id('m1'), START)
    recorder.write('mic', pcm(1))
    await expect(recorder.finalize()).rejects.toThrow('ENOENT')
  })
})

describe('mixRecording', () => {
  it('mixes across windows, ignores other recordings, and drops a trailing odd byte', async () => {
    const dir = await tempDir()
    await writeFile(join(dir, '.m1.mic.0.pcm'), pcm(7))
    await writeFile(join(dir, '.m1.others.33000.pcm'), Buffer.concat([pcm(-7), Buffer.from([1])]))
    await writeFile(join(dir, '.m2.mic.0.pcm'), pcm(1))
    await writeFile(join(dir, 'notes.txt'), 'x')
    const wav = await readFile(await mixRecording(dir, id('m1'), START) as string)
    const samples = samplesOf(wav)
    expect(samples.length).toBe(33000 * 16 + 1)
    expect(samples[0]).toBe(7)
    expect(samples.at(-1)).toBe(-7)
    expect((await readdir(dir)).sort()).toEqual(['.m2.mic.0.pcm', '2026-09-28-140509-m1.wav', 'notes.txt'])
  })

  it('returns nothing when the recording left no parts', async () => {
    await expect(mixRecording(await tempDir(), id('m1'), START)).resolves.toBeUndefined()
  })
})

describe('RecordingStore', () => {
  it('creates dated meeting directories, suffixing a taken name', async () => {
    const root = join(await tempDir(), 'meetings')
    const store = new RecordingStore(root)
    expect(await store.createMeetingDirectory(new Date(START))).toBe(join(root, '2026-09-28-1405'))
    expect(await store.createMeetingDirectory(new Date(START))).toBe(join(root, '2026-09-28-1405-2'))
    expect(await store.createMeetingDirectory(new Date(START))).toBe(join(root, '2026-09-28-1405-3'))
  })

  it('keeps recordings beside a meeting directory and elsewhere in a private directory, indexed by Session', async () => {
    const root = await tempDir()
    const store = new RecordingStore(root)
    const meetingDir = await store.createMeetingDirectory(new Date(START))
    expect(await store.prepare('s1', meetingDir)).toBe(join(meetingDir, 'recordings'))
    expect(await store.directoryOf('s1')).toBe(join(meetingDir, 'recordings'))
    expect(await store.prepare('s2', '/Users/someone/code-repo')).toBe(join(root, 'other', 's2', 'recordings'))
    expect(await store.prepare('s3', undefined)).toBe(join(root, 'other', 's3', 'recordings'))
    expect(await store.prepare('s4', root)).toBe(join(root, 'other', 's4', 'recordings'))
    await expect(store.prepare('../s', undefined)).rejects.toThrow('cannot name a recordings directory')
  })

  it('refuses index entries that are unsafe, missing, unreadable, or outside the root', async () => {
    const root = await tempDir()
    const store = new RecordingStore(root)
    expect(await store.directoryOf('../x')).toBeUndefined()
    expect(await store.directoryOf('never')).toBeUndefined()
    await mkdir(join(root, '.sessions', 'dir.path'), { recursive: true })
    await expect(store.directoryOf('dir')).rejects.toThrow('EISDIR')
    await writeFile(join(root, '.sessions', 'escape.path'), join(root, '..', 'elsewhere'))
    expect(await store.directoryOf('escape')).toBeUndefined()
    await writeFile(join(root, '.sessions', 'parent.path'), join(root, '..'))
    expect(await store.directoryOf('parent')).toBeUndefined()
  })

  it('lists finished recordings and finds one by id', async () => {
    const root = await tempDir()
    const store = new RecordingStore(root)
    expect(await store.list('s1')).toEqual([])
    const dir = await store.prepare('s1', undefined)
    await writeFile(join(dir, '2026-09-28-140509-m1.wav'), Buffer.alloc(48))
    await writeFile(join(dir, '.m2.mic.0.pcm'), pcm(1))
    await writeFile(join(dir, '2026-09-28-140509-m3.wav.partial'), Buffer.alloc(8))
    expect(await store.list('s1')).toEqual([{ meetingId: 'm1', path: join(dir, '2026-09-28-140509-m1.wav'), fileName: '2026-09-28-140509-m1.wav', bytes: 48 }])
    expect(await store.find('s1', 'm1')).toMatchObject({ meetingId: 'm1' })
    expect(await store.find('s1', 'm2')).toBeUndefined()
    expect(await store.find('s1', '../m1')).toBeUndefined()
    await rm(dir, { recursive: true })
    expect(await store.list('s1')).toEqual([])
    await writeFile(dir, 'not a directory')
    await expect(store.list('s1')).rejects.toThrow('ENOTDIR')
  })
})
