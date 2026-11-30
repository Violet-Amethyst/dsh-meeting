import test from 'node:test'
import assert from 'node:assert/strict'
import type { VoiceprintProvider } from '@deepseek-ai/dsh-voiceprint'
import MeetingController from '../../packages/meeting-controller/src/index.ts'
import { AssistantRuntime } from '../../packages/meeting-controller/src/assistant-runtime.ts'
import { MicVerification } from '../../packages/meeting-controller/src/mic-verification.ts'

const methods = MeetingController.prototype as any
function fixture(verification?: any) {
  const events: any[] = []
  const meeting = {
    info: { id: 'test-meeting', phase: 'recording', segments: 0 },
    abort: new AbortController(), speakers: new Map(), partials: new Map(), liveSegments: [] as any[],
    micVerification: verification,
  }
  const owner = { agent: { session: { append: (type: string, data: any) => events.push({ type, data }) } } }
  const controller = Object.create(methods)
  controller.broadcast = () => {}
  return { events, meeting, owner, controller }
}
const segment = (speaker?: string, final = true) => ({ final, speaker, text: 'What problem does PetPal solve?', startMs: 0, endMs: 1500 })

test('typed test question enters the meeting pipeline without audio and refuses a live capture', () => {
  const events: any[] = []
  const agent = { id: 'session-test', session: { append: (type: string, data: any) => events.push({ type, data }) } }
  const controller = Object.create(methods)
  controller.owners = new Map()
  let mode: string | undefined
  const lifecycle: Array<{ step: string; id: string; events: number }> = []
  controller.assistant = {
    beginMeeting: (_agent: unknown, id: string) => { lifecycle.push({ step: 'begin', id, events: events.length }) },
    runtime: () => ({ setMode: (value: string) => { mode = value } }),
    finishMeeting: async (_agent: unknown, id: string) => { lifecycle.push({ step: 'finish', id, events: events.length }) },
  }
  methods.testAssistantQuestion.call(controller, agent, ' What happens if a care record is wrong? ')
  assert.equal(mode, 'instant')
  assert.deepEqual(events.map(e => e.type), ['meeting/start', 'meeting/segment', 'meeting/stop'])
  assert.equal(events[0].data.provider, 'text-test')
  assert.deepEqual(events[0].data.sources, { mic: false, others: false })
  assert.equal(events[1].data.source, 'others')
  assert.equal(events[1].data.speaker, 'S2')
  assert.equal(events[1].data.text, 'What happens if a care record is wrong?')
  assert.equal(events[2].data.meetingId, events[0].data.meetingId)
  assert.deepEqual(lifecycle, [
    { step: 'begin', id: events[0].data.meetingId, events: 0 },
    { step: 'finish', id: events[0].data.meetingId, events: 3 },
  ])
  controller.owners.set(agent.id, { meeting: { info: { phase: 'recording' } } })
  assert.throws(() => methods.testAssistantQuestion.call(controller, agent, 'Question?'), /End the audio meeting/)
  assert.throws(() => methods.testAssistantQuestion.call(controller, agent, ' '), /1–4000/)
  assert.equal(events.length, 3)
})

test('unverified microphone speech is never attributed to me, including partials', () => {
  const f = fixture()
  methods.deliver.call(f.controller, f.owner, f.meeting, 'mic', segment(undefined, false))
  assert.equal(f.meeting.partials.get('mic').speaker, 'S1')
  methods.deliver.call(f.controller, f.owner, f.meeting, 'mic', segment())
  assert.equal(f.events[0].data.speaker, 'S1')
  assert.equal(f.events[0].data.source, 'mic')
})

test('provider speaker labels stay stable and separate without asserting user identity', () => {
  const f = fixture()
  for (const speaker of ['speaker-a', 'speaker-b', 'speaker-a']) {
    methods.deliver.call(f.controller, f.owner, f.meeting, 'mic', segment(speaker))
  }
  methods.deliver.call(f.controller, f.owner, f.meeting, 'others', segment('speaker-a'))
  assert.deepEqual(f.events.map(e => e.data.speaker), ['S1', 'S2', 'S1', 'S3'])
})

test('only a verified mic segment can be me; partials do not claim a match', async () => {
  const f = fixture({ speakerFor: async () => 'me' })
  methods.deliver.call(f.controller, f.owner, f.meeting, 'mic', segment(undefined, false))
  assert.equal(f.meeting.partials.get('mic').speaker, 'unknown')
  await methods.deliver.call(f.controller, f.owner, f.meeting, 'mic', segment())
  assert.equal(f.events[0].data.speaker, 'me')
})

test('missing provider or enrollment falls back to other-speaker processing', async () => {
  const controller = Object.create(methods)
  controller.ctx = { get: () => undefined }
  assert.equal(await methods.resolveAvailableMicVoice.call(controller), undefined)
})

test('Chinese and English samples save independently and keep the shared legacy profile', async () => {
  const controller = Object.create(methods)
  const profiles = new Map()
  const provider = {
    id: 'camplusplus',
    enroll: async ({ pcm16 }) => {
      if (pcm16[0] === 0) throw new Error('No signal in the sample')
      return [pcm16[0], pcm16[1]]
    },
    match: async (embedding: readonly number[]) => ({ isMatch: embedding[0] === 3, score: 1 }),
  }
  controller.ctx = { get: () => ({ get: () => provider, list: () => [provider] }) }
  controller.openVoiceprintDomain = async () => ({
    table: () => ({
      put: async (key: string, profile: unknown) => { profiles.set(key, profile) },
      get: (key: string) => profiles.get(key),
    }),
  })
  const save = (clip: number[], language?: 'zh' | 'en') => methods.enrollVoice.call(controller, {
    providerId: provider.id, clip: Buffer.from(clip).toString('base64'), language,
  })
  await save([7, 8])
  assert.deepEqual(await controller.voiceprintStatus(), { legacy: true, zh: false, en: false })
  await Promise.all([save([1, 2], 'zh'), save([5, 6], 'en')])
  await save([3, 4], 'zh')
  await assert.rejects(save([0, 0], 'en'), /No signal/)
  assert.deepEqual(await controller.voiceprintStatus(), { legacy: true, zh: true, en: true })
  assert.equal(await controller.voiceEnrolled(), true)
  assert.deepEqual(['self', 'self:zh', 'self:en'].map(key => profiles.get(key).embedding), [[7, 8], [3, 4], [5, 6]])

  const verification = new MicVerification(await controller.resolveAvailableMicVoice(), 30_000, 'en')
  verification.append(new Uint8Array(3200))
  assert.equal(await verification.speakerFor(0, 100, '我们确认一下进度。'), 'me')
  assert.equal(await verification.speakerFor(0, 100, 'Let’s go over the progress.'), 'other')
  assert.equal(await verification.speakerFor(0, 100, '我们确认一下 timeline。'), 'me')
})

test('when a sample language is missing the verifier can still use a saved reference', async () => {
  const calls: number[] = []
  const provider: VoiceprintProvider = {
    id: 'voice-fixture' as VoiceprintProvider['id'], label: 'Fixture',
    enroll: async () => { throw new Error('Not used by comparison') },
    match: async embedding => {
      calls.push(embedding[0]!)
      return { isMatch: true, score: 1 }
    },
  }
  const en = { provider, embedding: [2] }
  const legacy = { provider, embedding: [3] }
  for (const profiles of [{ en, legacy }, { en }, { legacy }]) {
    const verification = new MicVerification(profiles, 30_000, 'zh')
    verification.append(new Uint8Array(3200))
    assert.equal(await verification.speakerFor(0, 100, '我们确认一下进度。'), 'me')
  }
  assert.deepEqual(calls, [3, 2, 3])
})

test('unverified microphone question reaches the Instant answer pipeline', async () => {
  const updates: any[] = []
  let completed!: () => void
  const done = new Promise<void>(resolve => { completed = resolve })
  const runtime = new AssistantRuntime(
    { text: 'PetPal helps boarding facilities share care updates.', version: 1, coveredSeq: -1 },
    { mergeGapMs: 1000, maxTurnMs: 30000, maxTurnChars: 6000, recentTurns: 8, observeIntervalMs: 300000, trackDelayMs: 0, maxAnswerChars: 12000 },
    {
      summarize: async note => ({ text: note.text, coveredSeq: note.coveredSeq }),
      track: async turns => {
        assert.equal(turns.at(-1)?.identity, 'other')
        return { action: 'answer', question: turns.at(-1)!.text, kind: 'general' }
      },
      answer: async function* () { yield 'We help facilities '; yield 'keep pet parents informed.' },
    },
    update => {
      updates.push(update)
      if (update.type === 'answer' && update.status === 'complete') completed()
    },
    'instant',
  )
  runtime.setActive(true)
  const f = fixture()
  methods.deliver.call(f.controller, f.owner, f.meeting, 'mic', segment())
  runtime.accept({ seq: 1, ...f.events[0].data })
  try {
    await Promise.race([done, new Promise((_, reject) => {
      const timer = setTimeout(() => reject(new Error('No Instant reply')), 1000)
      timer.unref()
    })])
    assert.equal(updates.at(-1).text, 'We help facilities keep pet parents informed.')
  } finally { await runtime.dispose() }
})
