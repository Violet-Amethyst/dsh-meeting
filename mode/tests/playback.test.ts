import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import MeetingController from '../../packages/meeting-controller/src/index.ts'
import { parseByteRange } from '../../packages/meeting-controller/src/recorder.ts'
import { playbackTimeline, sentenceIndexAt, transcriptRows } from '../../packages/ui-meeting/src/client/meeting-turn-model.ts'

const segment = (seq: number, speaker: string, startMs: number, endMs: number, text: string, source = 'others') => ({ seq, source, speaker, startMs, endMs, text }) as any

test('a byte range resolves to inclusive positions, the whole file, or unsatisfiable', () => {
  assert.deepEqual(parseByteRange('bytes=0-1', 10), { start: 0, end: 1 })
  assert.deepEqual(parseByteRange('bytes=4-', 10), { start: 4, end: 9 })
  assert.deepEqual(parseByteRange('bytes=-3', 10), { start: 7, end: 9 })
  assert.deepEqual(parseByteRange('bytes=-30', 10), { start: 0, end: 9 })
  assert.deepEqual(parseByteRange('bytes=5-99', 10), { start: 5, end: 9 })
  for (const header of [null, 'bytes=0-1,4-5', 'items=0-1', 'bytes=-']) assert.equal(parseByteRange(header, 10), undefined, String(header))
  for (const header of ['bytes=10-', 'bytes=7-3', 'bytes=-0']) assert.equal(parseByteRange(header, 10), 'unsatisfiable', header)
})

test('the recording route serves ranges for seeking and plays inline on request', async () => {
  const home = await mkdtemp(join(tmpdir(), 'meeting-playback-'))
  const path = join(home, 'a.wav')
  await writeFile(path, '0123456789')
  const self: any = { recordingStore: { find: async (_: string, meeting: string) => meeting === 'm1' ? { path, fileName: '2026-11-04-100000-m1.wav', bytes: 10 } : undefined } }
  const fetchRecording = (meeting: string, headers: Record<string, string> = {}, extra = '', method = 'GET'): Promise<Response> =>
    (MeetingController.prototype as any).recordingResponse.call(self, new Request(`http://host/api/meeting.recording?sessionId=s1&meetingId=${meeting}${extra}`, { method, headers }))

  const whole = await fetchRecording('m1')
  assert.equal(whole.status, 200)
  assert.equal(await whole.text(), '0123456789')
  assert.equal(whole.headers.get('accept-ranges'), 'bytes')
  assert.match(whole.headers.get('content-disposition') ?? '', /^attachment/u)

  const part = await fetchRecording('m1', { range: 'bytes=2-5' }, '&disposition=inline')
  assert.equal(part.status, 206)
  assert.equal(await part.text(), '2345')
  assert.equal(part.headers.get('content-range'), 'bytes 2-5/10')
  assert.equal(part.headers.get('content-length'), '4')
  assert.equal(part.headers.get('content-disposition'), null)

  const outside = await fetchRecording('m1', { range: 'bytes=50-' })
  assert.equal(outside.status, 416)
  assert.equal(outside.headers.get('content-range'), 'bytes */10')

  const head = await fetchRecording('m1', { range: 'bytes=0-1' }, '', 'HEAD')
  assert.equal(head.status, 206)
  assert.equal(await head.text(), '')
  assert.equal((await fetchRecording('missing')).status, 404)
  await rm(home, { recursive: true })
})

test('a row keeps each sentence with its own times, and splits on speaker, channel or a long gap', () => {
  const rows = transcriptRows([
    segment(1, 'S1', 0, 900, 'one'), segment(2, 'S1', 1000, 1900, 'two'),
    segment(3, 'S1', 5000, 5900, 'gap'), segment(4, 'S2', 6000, 6900, 'other'),
    segment(5, 'me', 7000, 7900, 'mine', 'mic'),
  ])
  assert.deepEqual(rows.map(row => [row.speaker, row.startMs, row.endMs, row.text]), [['S1', 0, 1900, 'one two'], ['S1', 5000, 5900, 'gap'], ['S2', 6000, 6900, 'other'], ['me', 7000, 7900, 'mine']])
  assert.deepEqual(rows[0]?.parts.map(part => [part.key, part.startMs, part.endMs, part.text]), [['1', 0, 900, 'one'], ['2', 1000, 1900, 'two']])
})

test('the sentence playing is the last one begun, including during a gap', () => {
  const timeline = playbackTimeline([segment(2, 'S1', 2000, 2500, 'b'), segment(1, 'S1', 1000, 1500, 'a'), segment(3, 'S2', 2200, 2400, 'c')])
  assert.deepEqual(timeline.map(part => part.key), ['1', '2', '3'])
  assert.deepEqual([500, 1000, 1700, 2100, 2300, 9000].map(ms => sentenceIndexAt(timeline, ms)), [-1, 0, 0, 1, 2, 2])
  assert.equal(sentenceIndexAt([], 100), -1)
})
