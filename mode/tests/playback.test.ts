import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import MeetingController from '../../packages/meeting-controller/src/index.ts'
import { parseByteRange } from '../../packages/meeting-controller/src/recorder.ts'
import { assistTimeline, playbackTimeline, sentenceIndexAt, transcriptRows } from '../../packages/ui-meeting/src/client/meeting-turn-model.ts'
import type { MeetingId } from '../../packages/meeting-controller/src/types.ts'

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
    segment(1, 'S1', 0, 900, 'One.'), segment(2, 'S1', 8800, 9700, 'Two.'),
    segment(3, 'S1', 18_000, 18_900, 'After a pause'), segment(4, 'S2', 19_000, 19_900, 'Different speaker'),
    segment(5, 'S2', 20_000, 20_900, 'Different channel', 'mic'),
  ])
  assert.deepEqual(rows.map(row => row.text), ['One. Two.', 'After a pause', 'Different speaker', 'Different channel'])
  assert.deepEqual(rows[0]?.parts.map(part => [part.key, part.startMs, part.endMs, part.text]), [['1', 0, 900, 'One.'], ['2', 8800, 9700, 'Two.']])
})

test('Assist groups one speaker through a sentence continuation and preserves reply order', () => {
  const meetingId = 'm1' as MeetingId
  const segments = [
    segment(1, 'S1', 100, 200, '如果下个月搬家，'),
    segment(2, 'S1', 10_000, 10_500, '还能保留折扣吗？'),
    segment(3, 'S1', 11_000, 11_500, '新地址也适用吗？'),
    segment(4, 'S2', 12_000, 12_500, '我来确认一下。'),
    segment(5, 'unknown', 12_600, 12_700, '未知说话人一'),
    segment(6, 'unknown', 12_800, 12_900, '未知说话人二'),
  ]
  const timeline = assistTimeline({ meetings: [{ meetingId, startedAt: 1000, provider: 'test', providerLabel: 'Test', segments }] }, [
    { kind: 'suggestion', id: 'reply', meetingId, createdAt: 11_800, text: 'Private reply', sourceTurnIds: [`${meetingId}:1`], mode: 'instant', status: 'complete' },
  ])
  assert.deepEqual(timeline.map(item => item.kind === 'human' ? item.group.text : item.text), [
    '如果下个月搬家，还能保留折扣吗？', 'Private reply', '新地址也适用吗？', '我来确认一下。', '未知说话人一', '未知说话人二',
  ])
  const first = timeline[0]
  assert.ok(first?.kind === 'human')
  assert.equal(first.group.segments[1], segments[1])
})

test('the sentence playing is the last one begun, including during a gap', () => {
  const timeline = playbackTimeline([segment(2, 'S1', 2000, 2500, 'b'), segment(1, 'S1', 1000, 1500, 'a'), segment(3, 'S2', 2200, 2400, 'c')])
  assert.deepEqual(timeline.map(part => part.key), ['1', '2', '3'])
  assert.deepEqual([500, 1000, 1700, 2100, 2300, 9000].map(ms => sentenceIndexAt(timeline, ms)), [-1, 0, 0, 1, 2, 2])
  assert.equal(sentenceIndexAt([], 100), -1)
})
