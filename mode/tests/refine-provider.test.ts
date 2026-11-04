import test from 'node:test'
import assert from 'node:assert/strict'
import { assemblyAiModelName } from '../../packages/asr/asr-assemblyai/src/provider.ts'
import remoteFace from '../src/remote-face.ts'
import { TYPERT as hostFace } from '../src/typert-face.ts'

test('AssemblyAI model ids become picker names', () => {
  assert.equal(assemblyAiModelName('universal-3-6-pro'), 'Universal-3.6 Pro')
  assert.equal(assemblyAiModelName('universal-2'), 'Universal-2')
  assert.equal(assemblyAiModelName('slam-1'), 'slam-1')
})

test('both faces carry the chosen re-transcription provider', () => {
  for (const items of [remoteFace.descriptors, hostFace.invocations]) {
    const refine = items.find((item: any) => item.method === 'refineMeeting').parameters[1].codec.create()
    assert.deepEqual(refine.parse('meeting-1'), 'meeting-1')
    assert.deepEqual(refine.parse({ meetingId: 'meeting-1', provider: 'xai' }), { meetingId: 'meeting-1', provider: 'xai' })
    assert.equal(refine.safeParse({ provider: 'xai' }).success, false)
    const start = items.find((item: any) => item.method === 'start').parameters[1].codec.create()
    const request = { provider: 'assemblyai', language: 'en', sources: { mic: true, others: false }, refineProvider: 'xai' }
    assert.equal(start.parse(request).refineProvider, 'xai')
    const environment = items.find((item: any) => item.method === 'environment').result.create()
    const parsed = environment.parse({
      providers: [{ id: 'assemblyai', label: 'AssemblyAI Universal-3.6 Pro Realtime', fileLabel: 'AssemblyAI Universal-3.6 Pro', credentialRef: 'ASSEMBLYAI_API_KEY' }],
      defaultProvider: 'assemblyai', refineProvider: 'assemblyai',
    })
    assert.equal(parsed.providers[0].fileLabel, 'AssemblyAI Universal-3.6 Pro')
    assert.equal(parsed.refineProvider, 'assemblyai')
  }
})
