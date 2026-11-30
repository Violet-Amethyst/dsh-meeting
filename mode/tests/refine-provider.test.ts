import test from 'node:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { configuredSpeechProvider } from '../../packages/ui-meeting/src/client/provider-choice.ts'
import { XaiProvider } from '../../packages/asr/asr-xai/src/provider.ts'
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
    assert.equal(start.parse({ ...request, refineProvider: null }).refineProvider, null)
    const environment = items.find((item: any) => item.method === 'environment').result.create()
    const parsed = environment.parse({
      providers: [{ id: 'assemblyai', label: 'AssemblyAI Universal-3.6 Pro Realtime', fileLabel: 'AssemblyAI Universal-3.6 Pro', credentialRef: 'ASSEMBLYAI_API_KEY' }],
      defaultProvider: 'assemblyai', refineProvider: 'assemblyai',
    })
    assert.equal(parsed.providers[0].fileLabel, 'AssemblyAI Universal-3.6 Pro')
    assert.equal(parsed.refineProvider, 'assemblyai')
  }
})

test('saved and default choices only apply to configured providers', () => {
  assert.equal(configuredSpeechProvider([], ['xai', 'assemblyai']), '')
  assert.equal(configuredSpeechProvider([{id:'assemblyai'}], ['xai', undefined]), 'assemblyai')
  assert.equal(configuredSpeechProvider([{id:'xai'},{id:'assemblyai'}], ['assemblyai', 'xai']), 'assemblyai')
})

test('xAI receives the vocabulary as repeated key terms, before the file on a whole-file request', async () => {
  const home = await mkdtemp(join(tmpdir(), 'xai-keyterm-'))
  const path = join(home, 'a.wav')
  await writeFile(path, 'audio')
  let form: FormData | undefined
  const provider = new XaiProvider({
    id: 'xai', credentialRef: 'XAI_API_KEY', resolveApiKey: async () => 'key', endpoint: 'wss://example.invalid/v1/stt', model: 'm', endpointingMs: 400,
    connectTimeoutMs: 1000, endTimeoutMs: 1000, batchEndpoint: 'https://example.invalid/v1/stt', batchTimeoutMs: 1000,
    fetch: async (_url: unknown, init: any) => { form = init.body; return new Response(JSON.stringify({ text: '', words: [] })) },
  } as any)
  await provider.transcribeFile({ path, language: 'en', diarize: true, vocabulary: [' MoeGo ', 'moego', 'Gingr'], signal: new AbortController().signal } as any)
  assert.deepEqual(form?.getAll('keyterm'), ['MoeGo', 'Gingr'])
  const names = [...form!.keys()]
  assert.ok(names.lastIndexOf('keyterm') < names.indexOf('file'))
  await rm(home, { recursive: true })
})
