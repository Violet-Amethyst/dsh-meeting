// @vitest-environment jsdom
/** The sidebar meeting panel drives capture, start/stop, and key storage from the injected model. */
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import type { MeetingViewState } from '@deepseek-ai/dsh-api-meeting-controller/client'
import type { MeetingId, MeetingRecordingInfo, VoiceprintStatus } from '@deepseek-ai/dsh-api-meeting-controller/types'
import { CaptureError, type CaptureBrowser } from '../src/client/audio-capture.ts'
import { MeetingTab, type MeetingTabProps } from '../src/client/MeetingTab.tsx'
import { SpeechSetup, SpeechServicePickers } from '../src/client/SpeechSetup.tsx'
import { cloudSpeech } from '../../asr/asr-cloud/src/catalog.ts'
import { useSpeechServices, type SpeechServices } from '../src/client/speech-services.ts'
import { en } from '../src/client/locales.ts'

const startCapture = vi.hoisted(() => vi.fn())
vi.mock('../src/client/audio-capture.ts', async (importOriginal) => {
  const original = await importOriginal<typeof import('../src/client/audio-capture.ts')>()
  return { ...original, startCapture }
})

afterEach(() => { cleanup(); startCapture.mockReset(); localStorage.clear() })

const environment = {
  providers: [{ id: 'assemblyai', label: 'AssemblyAI', fileLabel: 'AssemblyAI file', credentialRef: 'ASSEMBLYAI_API_KEY' }, { id: 'xai', label: 'xAI', fileLabel: 'xAI file', credentialRef: 'XAI_API_KEY' }],
  defaultProvider: 'assemblyai', defaultLanguage: 'en',
}
const info = { id: 'm1' as MeetingId, provider: 'assemblyai', providerLabel: 'AssemblyAI', sources: { mic: true, others: true }, phase: 'recording' as const, startedAt: 1, segments: 2 }

interface MountOptions {
  browser?: () => CaptureBrowser
  voiceprintStatus?: () => Promise<VoiceprintStatus>
  enrollVoice?: () => Promise<void>
  recordings?: () => Promise<MeetingRecordingInfo[]>
}

function mount(initial: Partial<MeetingViewState> = {}, options: MountOptions = {}) {
  const state = createSnapshotStore<MeetingViewState>({ phase: 'idle', connected: true, partials: [], uplinks: {}, environment, ...initial })
  const view = {
    state,
    mount: vi.fn(() => () => {}),
    loadEnvironment: vi.fn(async () => {}),
    start: vi.fn(async () => { state.set({ ...state.getSnapshot(), phase: 'recording', info }) }),
    stop: vi.fn(async () => { state.set({ ...state.getSnapshot(), phase: 'stopped' }) }),
    send: vi.fn(),
    reconnect: vi.fn(),
    voiceprintStatus: vi.fn(options.voiceprintStatus ?? (async () => ({ legacy: false, zh: false, en: false }))),
    enrollVoice: vi.fn(options.enrollVoice ?? (async () => {})),
    recordings: vi.fn(options.recordings ?? (async () => [] as MeetingRecordingInfo[])),
    recordingUrl: vi.fn((meetingId: string) => `https://dsh.local/api/meeting.recording?meetingId=${meetingId}`),
  }
  const devices = [{ kind: 'audioinput', deviceId: 'mic-1', label: 'USB mic' }] as MediaDeviceInfo[]
  const browser = options.browser ?? (() => ({
    mediaDevices: { enumerateDevices: () => Promise.resolve(devices), getUserMedia: vi.fn(), getDisplayMedia: vi.fn() },
    createContext: () => ({}) as AudioContext,
  }))
  const useMeetingState = <S,>(selector: (value: MeetingViewState) => S): S => selector(useStore(state))
  const current = state.getSnapshot().environment
  const providers = current?.providers ?? []
  function Panel() {
    const [recognitionId, selectRecognition] = useState(current?.defaultProvider ?? '')
    const speechServices = { providers, recognitionId, refineId: providers[0]?.id ?? '', loading: current === undefined, failed: false,
      states: Object.fromEntries(providers.map(provider => [provider.credentialRef, {configured:true,writable:true}])),
      select: (_kind, id) => selectRecognition(id) } satisfies Pick<SpeechServices, 'providers' | 'recognitionId' | 'refineId' | 'loading' | 'failed' | 'states' | 'select'>
    const props = { useMeetingState, view, browser, speechServices, openSpeechSetup: vi.fn(), t: makeTranslate(en) } as unknown as MeetingTabProps
    return <MeetingTab {...props} />
  }
  return { rendered: render(<Panel />), view, state }
}

/** Minimal store subscription for the hook seat. */
import { useState, useSyncExternalStore } from 'react'
function useStore<T>(store: { getSnapshot: () => T; subscribe: (listener: () => void) => () => void }): T {
  return useSyncExternalStore(store.subscribe, store.getSnapshot)
}

describe('MeetingTab', () => {
  it('searches and remembers a supported language, and switches to a valid choice for another provider', async () => {
    startCapture.mockResolvedValue({ level: createSnapshotStore(0), stop: vi.fn() })
    const h = mount({ environment: {
      ...environment,
      providers: [
        { ...environment.providers[0], languages: ['auto', 'en', 'zh', 'fr', 'ja'], fileLanguages: ['auto', 'en', 'zh', 'fr', 'ja'] },
        { ...environment.providers[1], languages: ['auto', 'en', 'zh', 'es'], fileLanguages: ['auto', 'en', 'zh', 'es'] },
      ],
    } })
    fireEvent.click(h.rendered.getByRole('button', { name: '+ ' + en.languageAdd }))
    const search = h.rendered.getByRole('searchbox', { name: en.languageSearch })
    fireEvent.change(search, { target: { value: 'es' } })
    expect(h.rendered.getByText(en.languageNoMatch)).toBeTruthy()
    fireEvent.change(search, { target: { value: 'Français' } })
    fireEvent.click(h.rendered.getByRole('button', { name: /French/ }))
    expect(h.rendered.getByRole('radio', { name: 'French', checked: true })).toBeTruthy()
    expect(localStorage.getItem('dsh-meeting:added-languages')).toBe('["fr"]')

    const provider = h.rendered.getByRole('combobox', { name: en.provider })
    fireEvent.change(provider, { target: { value: 'xai' } })
    expect(h.rendered.queryByRole('radio', { name: 'French' })).toBeNull()
    expect(h.rendered.getByRole('radio', { name: en.language_en, checked: true })).toBeTruthy()
    fireEvent.change(provider, { target: { value: 'assemblyai' } })
    expect(h.rendered.getByRole('radio', { name: 'French', checked: true })).toBeTruthy()
    fireEvent.click(h.rendered.getByRole('radio', { name: en.language_auto }))
    fireEvent.click(h.rendered.getByRole('button', { name: en.start }))
    await waitFor(() => { expect(h.view.start).toHaveBeenCalledWith(expect.objectContaining({ language: 'auto' })) })
  })

  it('serializes simultaneous start gestures before permission settles', async () => {
    const capture = { level: createSnapshotStore(0), stop: vi.fn() }
    let grant!: (value: typeof capture) => void
    startCapture.mockImplementation(() => new Promise((resolve) => { grant = resolve }))
    const h = mount()
    fireEvent.click(h.rendered.getByRole('checkbox', { name: en.others }))
    const button = h.rendered.getByRole('button', { name: en.start })
    act(() => { button.click(); button.click() })
    expect(startCapture).toHaveBeenCalledOnce()
    expect(h.rendered.getByRole('button', { name: en.capturePreparing })).toBeTruthy()
    await act(async () => { grant(capture) })
    await waitFor(() => { expect(h.view.start).toHaveBeenCalledOnce() })
  })

  it('identifies desktop system audio and shows the matching macOS permission settings on failure', async () => {
    startCapture.mockRejectedValueOnce(new CaptureError('system-audio-permission'))
    const h = mount({}, {
      browser: () => ({
        mediaDevices: { enumerateDevices: async () => [], getUserMedia: vi.fn(), getDisplayMedia: vi.fn() },
        createContext: vi.fn(),
        nativeAudio: { version: 1, start: vi.fn() },
      }),
    })
    expect(h.rendered.getByRole('option', { name: en.othersSystem })).toBeTruthy()
    expect(h.rendered.queryByRole('option', { name: en.othersDisplay })).toBeNull()
    fireEvent.click(h.rendered.getByRole('checkbox', { name: en.roomMic }))
    fireEvent.click(h.rendered.getByRole('button', { name: en.start }))
    const message = en.captureFailed.replace('{source}', en.others).replace('{message}', en.captureSystemAudioPermission)
    expect(await h.rendered.findByText(message)).toBeTruthy()
    expect(h.view.start).not.toHaveBeenCalled()
  })

  it('serializes live device replacement, retains the old capture on refusal, and switches display sources', async () => {
    const capture = { level: createSnapshotStore(0), stop: vi.fn() }
    startCapture.mockResolvedValue(capture)
    const h = mount({ phase: 'recording', info })
    await waitFor(() => { expect(h.rendered.getByText('USB mic')).toBeTruthy() })
    const select = h.rendered.getByRole('combobox', { name: en.micDevice })
    let refuse!: (error: Error) => void
    startCapture.mockImplementationOnce(() => new Promise((_resolve, reject) => { refuse = reject }))
    act(() => {
      fireEvent.change(select, { target: { value: 'mic-1' } })
      fireEvent.change(select, { target: { value: '' } })
    })
    await act(async () => { refuse(new Error('device unavailable')) })
    await waitFor(() => { expect(h.rendered.getByRole('alert').textContent).toContain('device unavailable') })
    expect(startCapture).toHaveBeenCalledOnce()
    fireEvent.change(select, { target: { value: '' } })
    await waitFor(() => { expect(startCapture).toHaveBeenCalledTimes(2) })
    fireEvent.change(h.rendered.getByRole('combobox', { name: en.others }), { target: { value: 'device' } })
    await waitFor(() => { expect(h.rendered.getByRole('combobox', { name: en.othersDevice })).toBeTruthy() })
    fireEvent.change(h.rendered.getByRole('combobox', { name: en.others }), { target: { value: 'display' } })
    await waitFor(() => { expect(startCapture.mock.calls.at(-1)?.[1]).toEqual({ kind: 'display' }) })
  })

  it('ignores a late device refresh and tolerates refresh failure after capture', async () => {
    const capture = { level: createSnapshotStore(0), stop: vi.fn() }
    startCapture.mockResolvedValue(capture)
    let finish!: (devices: MediaDeviceInfo[]) => void
    const enumerate = vi.fn().mockResolvedValueOnce([]).mockImplementationOnce(() => new Promise((resolve) => { finish = resolve }))
    const h = mount({}, { browser: () => ({ mediaDevices: { enumerateDevices: enumerate } }) as unknown as CaptureBrowser })
    fireEvent.click(h.rendered.getByRole('checkbox', { name: en.others }))
    fireEvent.click(h.rendered.getByRole('button', { name: en.start }))
    await waitFor(() => { expect(h.view.start).toHaveBeenCalledOnce() })
    h.rendered.unmount()
    await act(async () => { finish([]) })
    enumerate.mockRejectedValue(new Error('device list failed'))
    const next = mount({}, { browser: () => ({ mediaDevices: { enumerateDevices: enumerate } }) as unknown as CaptureBrowser })
    fireEvent.click(next.rendered.getByRole('checkbox', { name: en.others }))
    fireEvent.click(next.rendered.getByRole('button', { name: en.start }))
    await waitFor(() => { expect(next.view.start).toHaveBeenCalledOnce() })
  })
  it('keeps capture during provider startup and releases the old device after a live switch', async () => {
    const first = { level: createSnapshotStore(0), stop: vi.fn() }
    const second = { level: createSnapshotStore(0), stop: vi.fn() }
    startCapture.mockResolvedValueOnce(first).mockResolvedValueOnce(second)
    const h = mount()
    let finish!: () => void
    h.view.start.mockImplementation(async () => {
      h.state.set({ ...h.state.getSnapshot(), phase: 'starting' })
      await new Promise<void>((resolve) => { finish = resolve })
      h.state.set({ ...h.state.getSnapshot(), phase: 'recording', info })
    })
    fireEvent.click(h.rendered.getByRole('checkbox', { name: en.others }))
    fireEvent.click(h.rendered.getByRole('button', { name: en.start }))
    await waitFor(() => { expect(h.view.start).toHaveBeenCalledOnce() })
    expect(first.stop).not.toHaveBeenCalled()
    await act(async () => { finish() })
    await waitFor(() => { expect(h.rendered.getByText('USB mic')).toBeTruthy() })
    fireEvent.change(h.rendered.getByRole('combobox', { name: en.micDevice }), { target: { value: 'mic-1' } })
    await waitFor(() => { expect(first.stop).toHaveBeenCalledOnce() })
    expect(second.stop).not.toHaveBeenCalled()
    fireEvent.click(h.rendered.getByRole('button', { name: en.stop }))
    await waitFor(() => { expect(second.stop).toHaveBeenCalledOnce() })
  })

  it('releases a permission result arriving after unmount without starting the provider', async () => {
    const capture = { level: createSnapshotStore(0), stop: vi.fn() }
    let grant!: (value: typeof capture) => void
    startCapture.mockImplementation(() => new Promise((resolve) => { grant = resolve }))
    const h = mount()
    fireEvent.click(h.rendered.getByRole('button', { name: en.start }))
    h.rendered.unmount()
    await act(async () => { grant(capture) })
    expect(capture.stop).toHaveBeenCalledOnce()
    expect(h.view.start).not.toHaveBeenCalled()
  })
  it('mounts the view, lists devices, and starts a meeting after capturing the enabled sources', async () => {
    const capture = { level: createSnapshotStore(0), stop: vi.fn() }
    startCapture.mockResolvedValue(capture)
    const h = mount()
    expect(h.view.mount).toHaveBeenCalledOnce()
    expect(h.view.loadEnvironment).toHaveBeenCalledOnce()
    await waitFor(() => { expect(h.rendered.getByRole('combobox', { name: en.micDevice })).toBeTruthy() })
    await waitFor(() => { expect(h.rendered.getByText('USB mic')).toBeTruthy() })
    fireEvent.change(h.rendered.getByRole('combobox', { name: en.micDevice }), { target: { value: 'mic-1' } })
    fireEvent.change(h.rendered.getByRole('combobox', { name: en.provider }), { target: { value: 'xai' } })
    fireEvent.click(h.rendered.getByRole('radio', { name: en.language_zh }))
    fireEvent.click(h.rendered.getByRole('button', { name: en.start }))
    await waitFor(() => { expect(h.view.start).toHaveBeenCalledOnce() })
    expect(startCapture).toHaveBeenCalledTimes(2)
    expect(startCapture.mock.calls[0]?.[1]).toEqual({ kind: 'microphone', deviceId: 'mic-1' })
    expect(startCapture.mock.calls[1]?.[1]).toEqual({ kind: 'display' })
    expect(h.view.start).toHaveBeenCalledWith({ provider: 'xai', refineProvider: 'assemblyai', language: 'zh', sources: { mic: true, others: true } })
    const onFrame = startCapture.mock.calls[0]?.[2] as (frame: ArrayBuffer) => void
    onFrame(new ArrayBuffer(4))
    expect(h.view.send).toHaveBeenCalledWith('mic', expect.any(ArrayBuffer))
    act(() => { capture.level.set(0.4) })
    await waitFor(() => { expect(h.rendered.getByRole('button', { name: en.stop })).toBeTruthy() })
    expect(h.rendered.getByText(en.segments.replace('{count}', '2'))).toBeTruthy()
    fireEvent.click(h.rendered.getByRole('button', { name: en.stop }))
    await waitFor(() => { expect(h.view.stop).toHaveBeenCalledOnce() })
    expect(capture.stop).toHaveBeenCalled()
  })

  it('captures an input device for the other channel, releases captures when a start is refused, and reports capture failures', async () => {
    const capture = { level: createSnapshotStore(0), stop: vi.fn() }
    startCapture.mockResolvedValue(capture)
    const h = mount()
    h.view.start.mockImplementation(async () => { h.state.set({ ...h.state.getSnapshot(), phase: 'failed', issue: 'providerFailed', error: 'no key' }) })
    fireEvent.click(h.rendered.getByRole('checkbox', { name: en.roomMic }))
    fireEvent.change(h.rendered.getByRole('combobox', { name: en.others }), { target: { value: 'device' } })
    await waitFor(() => { expect(h.rendered.getByRole('combobox', { name: en.othersDevice })).toBeTruthy() })
    fireEvent.change(h.rendered.getByRole('combobox', { name: en.othersDevice }), { target: { value: 'mic-1' } })
    fireEvent.click(h.rendered.getByRole('button', { name: en.start }))
    await waitFor(() => { expect(h.view.start).toHaveBeenCalledOnce() })
    expect(startCapture.mock.calls[0]?.[1]).toEqual({ kind: 'device', deviceId: 'mic-1' })
    expect(h.view.start).toHaveBeenCalledWith({ provider: 'assemblyai', refineProvider: 'assemblyai', language: 'en', sources: { mic: false, others: true } })
    await waitFor(() => { expect(h.rendered.getByRole('alert').textContent).toContain('no key') })
    expect(capture.stop).toHaveBeenCalled()

    startCapture.mockRejectedValueOnce(new CaptureError('noAudio'))
    fireEvent.click(h.rendered.getByRole('button', { name: en.start }))
    await waitFor(() => { expect(h.rendered.getByRole('alert').textContent).toContain(en.captureNoAudio) })
    expect(h.view.start).toHaveBeenCalledOnce()
    startCapture.mockRejectedValueOnce(new CaptureError('permission'))
    fireEvent.click(h.rendered.getByRole('button', { name: en.start }))
    await waitFor(() => { expect(h.rendered.getByRole('alert').textContent).toContain(en.capturePermission) })
    startCapture.mockRejectedValueOnce(new Error('boom'))
    fireEvent.click(h.rendered.getByRole('button', { name: en.start }))
    await waitFor(() => { expect(h.rendered.getByRole('alert').textContent).toContain('boom') })
    startCapture.mockRejectedValueOnce('plain')
    fireEvent.click(h.rendered.getByRole('button', { name: en.start }))
    await waitFor(() => { expect(h.rendered.getByRole('alert').textContent).toContain('plain') })
  })

  it('stops the mic capture when the others capture fails and reports a capture that ends on its own', async () => {
    const micCapture = { level: createSnapshotStore(0), stop: vi.fn() }
    startCapture.mockResolvedValueOnce(micCapture).mockRejectedValueOnce(new CaptureError('unavailable'))
    const h = mount()
    fireEvent.click(h.rendered.getByRole('button', { name: en.start }))
    await waitFor(() => { expect(h.rendered.getByRole('alert').textContent).toContain(en.captureUnavailable) })
    expect(micCapture.stop).toHaveBeenCalled()
    expect(h.view.start).not.toHaveBeenCalled()

    const ending = { level: createSnapshotStore(0), stop: vi.fn() }
    startCapture.mockReset()
    startCapture.mockResolvedValue(ending)
    fireEvent.click(h.rendered.getByRole('checkbox', { name: en.others }))
    fireEvent.click(h.rendered.getByRole('button', { name: en.start }))
    await waitFor(() => { expect(h.view.start).toHaveBeenCalledOnce() })
    const onEnded = startCapture.mock.calls[0]?.[3] as () => void
    act(() => { onEnded() })
    await waitFor(() => { expect(h.rendered.getByRole('alert').textContent).toContain(en.captureEnded.replace('{source}', en.mic)) })
  })

  it('starts in English when no language preference is available', async () => {
    startCapture.mockResolvedValue({ level: createSnapshotStore(0), stop: vi.fn() })
    const h = mount({ environment: { providers: environment.providers, defaultProvider: environment.defaultProvider } })
    fireEvent.click(h.rendered.getByRole('checkbox', { name: en.others }))
    fireEvent.click(h.rendered.getByRole('button', { name: en.start }))
    await waitFor(() => { expect(h.view.start).toHaveBeenCalledWith({ provider: 'assemblyai', refineProvider: 'assemblyai', language: 'en', sources: { mic: true, others: false } }) })
  })

  it('tolerates a device listing that fails', async () => {
    const h = mount({}, { browser: () => ({ mediaDevices: { enumerateDevices: () => Promise.reject(new Error('no devices')) }, createContext: () => ({}) as AudioContext } as unknown as CaptureBrowser) })
    await waitFor(() => { expect(h.rendered.getByRole('combobox', { name: en.micDevice })).toBeTruthy() })
    expect(h.rendered.getByRole('combobox', { name: en.micDevice }).querySelectorAll('option')).toHaveLength(1)
  })

  it('reports an unavailable browser without devices and shows the reconnect control when disconnected', async () => {
    const h = mount({ phase: 'stopped', connected: false, info: { ...info, phase: 'stopped', stopReason: 'user' } }, { browser: () => { throw new CaptureError('unavailable') } })
    expect(h.rendered.getByText(en.stopped)).toBeTruthy()
    fireEvent.click(h.rendered.getByRole('button', { name: en.reconnect }))
    expect(h.view.reconnect).toHaveBeenCalledOnce()
    fireEvent.click(h.rendered.getByRole('button', { name: en.start }))
    await waitFor(() => { expect(h.rendered.getByRole('alert').textContent).toContain(en.captureUnavailable) })
    expect(h.view.start).not.toHaveBeenCalled()
  })

  it('shows live channels and partials while recording, and translates Remote issues', () => {
    const recording = mount({
      phase: 'recording', info, uplinks: { mic: 'open', others: 'closed' },
      partials: [{ source: 'mic', speaker: 'me', text: 'hel' }, { source: 'others', speaker: 'S1', text: 'hi' }],
    })
    expect(recording.rendered.getByText(en.recording)).toBeTruthy()
    expect(recording.rendered.getByText('hel')).toBeTruthy()
    expect(recording.rendered.getAllByText(en.me).length).toBeGreaterThan(0)
    expect(recording.rendered.getByText(`${en.uplink}: ${en.uplinkOpen}`)).toBeTruthy()
    expect(recording.rendered.getByText(`${en.uplink}: ${en.uplinkClosed}`)).toBeTruthy()
    cleanup()
    const connecting = mount({ phase: 'recording', info, uplinks: {} })
    expect(connecting.rendered.getAllByText(`${en.uplink}: ${en.uplinkConnecting}`)).toHaveLength(2)
    cleanup()
    const busy = mount({ phase: 'stopping', info })
    expect(busy.rendered.getAllByText(en.stopping).length).toBeGreaterThan(0)
    cleanup()
    const starting = mount({ phase: 'starting' })
    expect(starting.rendered.getAllByText(en.starting).length).toBeGreaterThan(0)
    cleanup()
    const failed = mount({ phase: 'failed', issue: 'alreadyActive', error: 'busy' })
    expect(failed.rendered.getByRole('alert').textContent).toBe(en.alreadyActive)
    cleanup()
    const plain = mount({ phase: 'failed', error: 'offline' })
    expect(plain.rendered.getByRole('alert').textContent).toBe('offline')
    cleanup()
    const provider = mount({ phase: 'failed', issue: 'providerFailed' })
    expect(provider.rendered.getByRole('alert').textContent).toBe(en.providerFailed.replace('{message}', ''))
    cleanup()
    const loading = mount({ environment: undefined })
    expect((loading.rendered.getByRole('button', { name: en.start }) as HTMLButtonElement).disabled).toBe(true)
    expect(loading.rendered.getByRole('combobox', { name: en.provider })).toHaveProperty('disabled', true)
  })

  it('keeps both services empty until the password form successfully saves a key', async () => {
    const store = vi.fn(async (): Promise<string | undefined> => undefined).mockResolvedValueOnce('refused')
    const credentials = { describe: async () => ({configured:false,writable:true}), store }
    const load = async () => environment
    const t = makeTranslate(en)
    function Setup() {
      const services = useSpeechServices(load, credentials, true)
      const [providerId, setProviderId] = useState<string>()
      return <>
        <SpeechServicePickers services={services} openSetup={(_kind, id) => setProviderId(id)} t={t} />
        {providerId && <SpeechSetup services={services} selection={{kind:'refine',providerId}} close={() => setProviderId(undefined)} t={t} />}
      </>
    }
    const h = render(<Setup />)
    const recognition = h.getByRole('combobox', {name:en.provider}) as HTMLSelectElement
    const refine = h.getByRole('combobox', {name:en.refineProvider}) as HTMLSelectElement
    await waitFor(() => { expect(refine.disabled).toBe(false) })
    expect([recognition.value,refine.value]).toEqual(['',''])
    fireEvent.change(refine, {target:{value:'setup:xai'}})
    const input = h.getByLabelText(en.speechKeyLabel)
    expect(input).toHaveProperty('type','password')
    fireEvent.change(input, {target:{value:' sample-key '}})
    fireEvent.click(h.getByRole('button', {name:en.speechSave}))
    expect(await h.findByText(en.speechSaveFailed)).toBeTruthy()
    expect([recognition.value,refine.value]).toEqual(['',''])
    fireEvent.click(h.getByRole('button', {name:en.speechSave}))
    await waitFor(() => { expect([recognition.value,refine.value]).toEqual(['xai','xai']) })
    expect(store).toHaveBeenLastCalledWith('XAI_API_KEY','sample-key')
    expect(h.queryByLabelText(en.speechKeyLabel)).toBeNull()
  })

  it('offers all four cloud providers in both pickers and stores Tencent credentials together', async () => {
    const store = vi.fn(async (): Promise<string | undefined> => undefined)
    const credentials = { describe: async () => ({ configured: false, writable: true }), store }
    const load = async () => ({ ...environment, providers: [...environment.providers, ...Object.entries(cloudSpeech).map(([id, spec]) => ({
      id, label: spec.label, fileLabel: spec.fileLabel, credentialRef: spec.ref,
    }))] })
    const t = makeTranslate(en)
    function Setup() {
      const services = useSpeechServices(load, credentials, true)
      const [providerId, setProviderId] = useState<string>()
      return <>
        <SpeechServicePickers services={services} openSetup={(_kind, id) => setProviderId(id)} t={t} />
        {providerId && <SpeechSetup services={services} selection={{ kind: 'refine', providerId }} close={() => setProviderId(undefined)} t={t} />}
      </>
    }
    const h = render(<Setup />)
    const recognition = h.getByRole('combobox', { name: en.provider }) as HTMLSelectElement
    const refine = h.getByRole('combobox', { name: en.refineProvider }) as HTMLSelectElement
    await waitFor(() => { expect(refine.disabled).toBe(false) })
    for (const id of Object.keys(cloudSpeech)) {
      for (const picker of [recognition, refine]) expect(picker.querySelector(`option[value="setup:${id}"]`)).toBeTruthy()
    }
    fireEvent.change(refine, { target: { value: 'setup:tencent' } })
    expect(h.getByRole('link', { name: en.speechAccountAppId }).getAttribute('href')).toBe(cloudSpeech.tencent.account)
    expect(h.getByLabelText('SecretKey')).toHaveProperty('type', 'password')
    for (const [label, value] of [['AppID', 'bad'], ['SecretID', 'id-example'], ['SecretKey', 'key-example']]) {
      fireEvent.change(h.getByLabelText(label!), { target: { value } })
    }
    fireEvent.click(h.getByRole('button', { name: en.speechSave }))
    expect(await h.findByText(en.speechFieldsInvalid)).toBeTruthy()
    expect(store).not.toHaveBeenCalled()
    fireEvent.change(h.getByLabelText('AppID'), { target: { value: '123456' } })
    fireEvent.click(h.getByRole('button', { name: en.speechSave }))
    await waitFor(() => { expect([recognition.value, refine.value]).toEqual(['tencent', 'tencent']) })
    expect(store).toHaveBeenCalledWith('TENCENT_ASR_CREDENTIALS', JSON.stringify({
      appId: '123456', secretId: 'id-example', secretKey: 'key-example',
    }))
    expect(h.queryByLabelText('SecretKey')).toBeNull()
  })

  it('offers voice enrollment only when a voiceprint provider exists', () => {
    const withoutVoiceprint = mount()
    fireEvent.click(withoutVoiceprint.rendered.getByText(en.myVoiceprint))
    expect(withoutVoiceprint.rendered.getByText(en.enrollUnavailable)).toBeTruthy()
    expect(withoutVoiceprint.rendered.queryByRole('button', { name: en.enrollButton })).toBeNull()
    cleanup()

    const withVoiceprint = mount({ environment: { ...environment, voiceprintProviderId: 'camplusplus' } })
    fireEvent.click(withVoiceprint.rendered.getByText(en.myVoiceprint))
    expect(withVoiceprint.rendered.getByRole('button', { name: en.enrollButton })).toBeTruthy()
  })

  it('leaves enrollment status unknown when the initial voiceprint status check fails', async () => {
    const h = mount({ environment: { ...environment, voiceprintProviderId: 'camplusplus' } }, {
      voiceprintStatus: () => Promise.reject(new Error('offline')),
    })
    fireEvent.click(h.rendered.getByText(en.myVoiceprint))
    await act(async () => {})
    expect(h.rendered.getByText(en.voiceChecking)).toBeTruthy()
  })

  it('reports a page without media services without calling startCapture', async () => {
    const h = mount(
      { environment: { ...environment, voiceprintProviderId: 'camplusplus' } },
      { browser: () => { throw new CaptureError('unavailable') } },
    )
    fireEvent.click(h.rendered.getByText(en.myVoiceprint))
    fireEvent.click(h.rendered.getByRole('button', { name: en.enrollButton }))
    await waitFor(() => { expect(h.rendered.getByText(en.enrollFailed.replace('{message}', en.captureUnavailable))).toBeTruthy() })
    expect(startCapture).not.toHaveBeenCalled()
  })

  it('drops a voiceprint status response that arrives after the section unmounts', async () => {
    const settled = Promise.withResolvers<VoiceprintStatus>()
    const h = mount({ environment: { ...environment, voiceprintProviderId: 'camplusplus' } }, { voiceprintStatus: () => settled.promise })
    expect(h.view.voiceprintStatus).toHaveBeenCalledOnce()
    h.rendered.unmount()
    await act(async () => { settled.resolve({ legacy: true, zh: false, en: false }) })
  })

  it('records a reference clip and enrolls it, reporting the resulting status', async () => {
    startCapture.mockImplementation(async (_browser: unknown, _source: unknown, onFrame: (frame: ArrayBuffer) => void) => {
      for (let i = 0; i < 120; i += 1) onFrame(new ArrayBuffer(4))
      return { level: createSnapshotStore(0), stop: vi.fn() }
    })
    const h = mount({ environment: { ...environment, voiceprintProviderId: 'camplusplus' } })
    fireEvent.click(h.rendered.getByText(en.myVoiceprint))
    fireEvent.click(h.rendered.getByRole('button', { name: en.enrollButton }))
    fireEvent.click(await h.rendered.findByRole('button', { name: en.enrollSave }))
    await waitFor(() => { expect(h.view.enrollVoice).toHaveBeenCalledWith('camplusplus', expect.any(String), 'en') })
    await waitFor(() => { expect(h.rendered.getByText(en.enrollDone)).toBeTruthy() })
    expect(h.rendered.getByText(en.voiceSampleCount.replace('{count}', '1'))).toBeTruthy()
    expect(h.rendered.getByRole('button', { name: en.enrollAgain })).toBeTruthy()
  })

  it('shows one language at a time and saves the Chinese sample with its own recording progress', async () => {
    let deliver!: (frame: ArrayBuffer) => void
    startCapture.mockImplementation(async (_browser: unknown, _source: unknown, onFrame: (frame: ArrayBuffer) => void) => {
      deliver = onFrame
      return { level: createSnapshotStore(0), stop: vi.fn() }
    })
    const h = mount({ environment: { ...environment, voiceprintProviderId: 'camplusplus' } })
    fireEvent.click(h.rendered.getByText(en.myVoiceprint))
    expect(h.rendered.getByText(en.enrollScriptEn)).toBeTruthy()
    fireEvent.click(h.rendered.getByRole('button', { name: en.voiceSampleZh }))
    expect(h.rendered.getByText(en.enrollScriptZh)).toHaveProperty('lang', 'zh-CN')
    expect(h.rendered.queryByText(en.enrollScriptEn)).toBeNull()
    fireEvent.click(h.rendered.getByRole('button', { name: en.enrollButton }))
    await waitFor(() => { expect(startCapture).toHaveBeenCalledOnce() })
    act(() => { for (let i = 0; i < 10; i += 1) deliver(new ArrayBuffer(4)) })
    expect(h.rendered.getByRole('button', { name: en.enrollRecording.replace('{seconds}', '1').replace('{total}', '12') })).toBeTruthy()
    expect(h.rendered.getByRole('progressbar', { name: en.voiceRecordingProgress })).toHaveProperty('value', 1)
    act(() => { for (let i = 0; i < 110; i += 1) deliver(new ArrayBuffer(4)) })
    fireEvent.click(await h.rendered.findByRole('button', { name: en.enrollSave }))
    await waitFor(() => {
      expect(h.view.enrollVoice).toHaveBeenCalledWith('camplusplus', expect.any(String), 'zh')
      expect(h.rendered.getByRole('button', { name: en.voiceSampleZh }).textContent).toContain(en.voiceSampleReady)
    })
    expect(h.rendered.getByRole('button', { name: en.voiceSampleEn }).textContent).toContain(en.voiceSampleMissing)
  })

  it('reports a mic-capture failure without calling enrollVoice', async () => {
    startCapture.mockRejectedValueOnce(new CaptureError('permission'))
    const h = mount({ environment: { ...environment, voiceprintProviderId: 'camplusplus' } })
    fireEvent.click(h.rendered.getByText(en.myVoiceprint))
    fireEvent.click(h.rendered.getByRole('button', { name: en.enrollButton }))
    await waitFor(() => { expect(h.rendered.getByText(en.enrollFailed.replace('{message}', en.capturePermission))).toBeTruthy() })
    expect(h.view.enrollVoice).not.toHaveBeenCalled()
  })

  it('reports a captured-clip-too-short failure without calling enrollVoice', async () => {
    type Capture = (browser: unknown, source: unknown, onFrame: (frame: ArrayBuffer) => void, onEnded: () => void) => Promise<unknown>
    startCapture.mockImplementation((async (_browser, _source, onFrame, onEnded) => {
      onFrame(new ArrayBuffer(4))
      onEnded()
      return { level: createSnapshotStore(0), stop: vi.fn() }
    }) as Capture)
    const h = mount({ environment: { ...environment, voiceprintProviderId: 'camplusplus' } })
    fireEvent.click(h.rendered.getByText(en.myVoiceprint))
    fireEvent.click(h.rendered.getByRole('button', { name: en.enrollButton }))
    await waitFor(() => { expect(h.rendered.getByText(en.captureEnded.replace('{source}', en.mic))).toBeTruthy() })
    expect(h.view.enrollVoice).not.toHaveBeenCalled()
  })

  it('reports a failed enrollment without marking the voice as enrolled', async () => {
    startCapture.mockImplementation(async (_browser: unknown, _source: unknown, onFrame: (frame: ArrayBuffer) => void) => {
      for (let i = 0; i < 120; i += 1) onFrame(new ArrayBuffer(4))
      return { level: createSnapshotStore(0), stop: vi.fn() }
    })
    const h = mount(
      { environment: { ...environment, voiceprintProviderId: 'camplusplus' } },
      { enrollVoice: () => Promise.reject(new Error('no voiceprint seam')) },
    )
    fireEvent.click(h.rendered.getByText(en.myVoiceprint))
    fireEvent.click(h.rendered.getByRole('button', { name: en.enrollButton }))
    fireEvent.click(await h.rendered.findByRole('button', { name: en.enrollSave }))
    await waitFor(() => { expect(h.rendered.getByText(en.enrollFailed.replace('{message}', 'no voiceprint seam'))).toBeTruthy() })
    expect(h.rendered.queryByText(en.voiceSampleCount.replace('{count}', '1'))).toBeNull()
  })

  it('lists saved recordings, reloads them when a meeting stops, and downloads one through a checked same-origin link', async () => {
    const at = new Date(2026, 8, 28, 14, 5).getTime()
    const listed: MeetingRecordingInfo[] = [
      { meetingId: 'm1' as MeetingId, startedAt: at, durationMs: 125_000, bytes: 4_000_044 },
      { meetingId: 'm2' as MeetingId, startedAt: at, durationMs: 3_725_000, bytes: 119_200_044 },
    ]
    const recordings = vi.fn(async () => listed)
    const h = mount({}, { recordings })
    await waitFor(() => { expect(h.rendered.getByText('9/28 14:05 · 2:05 · 4.0 MB')).toBeTruthy() })
    expect(h.rendered.getByText('9/28 14:05 · 1:02:05 · 119.2 MB')).toBeTruthy()
    act(() => { h.state.set({ ...h.state.getSnapshot(), phase: 'recording' }) })
    act(() => { h.state.set({ ...h.state.getSnapshot(), phase: 'stopped' }) })
    await waitFor(() => { expect(recordings).toHaveBeenCalledTimes(2) })

    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const fetch = vi.fn(async () => new Response(null, { status: 200 }))
    vi.stubGlobal('fetch', fetch)
    try {
      fireEvent.click(h.rendered.getAllByRole('button', { name: en.recordingDownload })[0] as HTMLElement)
      await waitFor(() => { expect(click).toHaveBeenCalledOnce() })
      expect(fetch).toHaveBeenCalledWith('https://dsh.local/api/meeting.recording?meetingId=m1', { method: 'HEAD' })
      fetch.mockResolvedValueOnce(new Response(null, { status: 404 }))
      fireEvent.click(h.rendered.getAllByRole('button', { name: en.recordingDownload })[1] as HTMLElement)
      await waitFor(() => { expect(h.rendered.getByRole('alert').textContent).toBe(en.recordingFailed.replace('{message}', 'HTTP 404')) })
      fetch.mockRejectedValueOnce(new Error('offline'))
      fireEvent.click(h.rendered.getAllByRole('button', { name: en.recordingDownload })[1] as HTMLElement)
      await waitFor(() => { expect(h.rendered.getByRole('alert').textContent).toBe(en.recordingFailed.replace('{message}', 'offline')) })
      fetch.mockRejectedValueOnce('blocked')
      fireEvent.click(h.rendered.getAllByRole('button', { name: en.recordingDownload })[1] as HTMLElement)
      await waitFor(() => { expect(h.rendered.getByRole('alert').textContent).toBe(en.recordingFailed.replace('{message}', 'blocked')) })
      expect(click).toHaveBeenCalledOnce()
    } finally {
      click.mockRestore()
      vi.unstubAllGlobals()
    }
  })

  it('says when nothing is saved yet, hides the list when it cannot load, and drops an answer that arrives after unmount', async () => {
    const empty = mount()
    await waitFor(() => { expect(empty.rendered.getByText(en.recordingsEmpty)).toBeTruthy() })
    cleanup()
    const failing = mount({}, { recordings: () => Promise.reject(new Error('offline')) })
    await waitFor(() => { expect(failing.view.recordings).toHaveBeenCalled() })
    expect(failing.rendered.queryByText(en.recordings)).toBeNull()
    cleanup()
    const late = Promise.withResolvers<MeetingRecordingInfo[]>()
    const unmounted = mount({}, { recordings: () => late.promise })
    unmounted.rendered.unmount()
    await act(async () => { late.resolve([]) })
  })
})
