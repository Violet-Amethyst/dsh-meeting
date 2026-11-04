// @vitest-environment jsdom
/** The sidebar meeting panel drives capture, start/stop, and key storage from the injected model. */
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import type { MeetingViewState } from '@deepseek-ai/dsh-api-meeting-controller/client'
import type { MeetingId, MeetingRecordingInfo } from '@deepseek-ai/dsh-api-meeting-controller/types'
import { CaptureError, type CaptureBrowser } from '../src/client/audio-capture.ts'
import { MeetingTab, type MeetingTabProps } from '../src/client/MeetingTab.tsx'
import { en } from '../src/client/locales.ts'

const startCapture = vi.hoisted(() => vi.fn())
vi.mock('../src/client/audio-capture.ts', async (importOriginal) => {
  const original = await importOriginal<typeof import('../src/client/audio-capture.ts')>()
  return { ...original, startCapture }
})

afterEach(() => { cleanup(); startCapture.mockReset() })

const environment = {
  providers: [{ id: 'assemblyai', label: 'AssemblyAI', credentialRef: 'ASSEMBLYAI_API_KEY' }, { id: 'xai', label: 'xAI', credentialRef: 'XAI_API_KEY' }],
  defaultProvider: 'assemblyai', defaultLanguage: 'en',
}
const info = { id: 'm1' as MeetingId, provider: 'assemblyai', providerLabel: 'AssemblyAI', sources: { mic: true, others: true }, phase: 'recording' as const, startedAt: 1, segments: 2 }

interface MountOptions {
  browser?: () => CaptureBrowser
  describe?: (ref: string) => Promise<{ configured: boolean; writable: boolean } | undefined>
  voiceEnrolled?: boolean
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
    voiceEnrolled: vi.fn(async () => options.voiceEnrolled ?? false),
    enrollVoice: vi.fn(options.enrollVoice ?? (async () => {})),
    recordings: vi.fn(options.recordings ?? (async () => [] as MeetingRecordingInfo[])),
    recordingUrl: vi.fn((meetingId: string) => `https://dsh.local/api/meeting.recording?meetingId=${meetingId}`),
  }
  const store = vi.fn(async () => undefined as string | undefined)
  const credentials = { describe: options.describe ?? (async () => ({ configured: false, writable: true })), store }
  const devices = [{ kind: 'audioinput', deviceId: 'mic-1', label: 'USB mic' }] as MediaDeviceInfo[]
  const browser = options.browser ?? (() => ({
    mediaDevices: { enumerateDevices: () => Promise.resolve(devices), getUserMedia: vi.fn(), getDisplayMedia: vi.fn() },
    createContext: () => ({}) as AudioContext,
  }))
  const useMeetingState = <S,>(selector: (value: MeetingViewState) => S): S => selector(useStore(state))
  const props = { useMeetingState, view, browser, credentials, t: makeTranslate(en) } as unknown as MeetingTabProps
  const rendered = render(<MeetingTab {...props} />)
  return { rendered, view, state, store, credentials }
}

/** Minimal store subscription for the hook seat. */
import { useSyncExternalStore } from 'react'
function useStore<T>(store: { getSnapshot: () => T; subscribe: (listener: () => void) => () => void }): T {
  return useSyncExternalStore(store.subscribe, store.getSnapshot)
}

describe('MeetingTab', () => {
  it('serializes simultaneous start gestures before permission settles', async () => {
    const capture = { level: createSnapshotStore(0), stop: vi.fn() }
    let grant!: (value: typeof capture) => void
    startCapture.mockImplementation(() => new Promise((resolve) => { grant = resolve }))
    const h = mount()
    fireEvent.click(h.rendered.getByRole('checkbox', { name: en.others }))
    const button = h.rendered.getByRole('button', { name: en.start })
    act(() => { button.click(); button.click() })
    expect(startCapture).toHaveBeenCalledOnce()
    await act(async () => { grant(capture) })
    await waitFor(() => { expect(h.view.start).toHaveBeenCalledOnce() })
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
    fireEvent.change(h.rendered.getByRole('combobox', { name: en.language }), { target: { value: 'zh' } })
    fireEvent.click(h.rendered.getByRole('button', { name: en.start }))
    await waitFor(() => { expect(h.view.start).toHaveBeenCalledOnce() })
    expect(startCapture).toHaveBeenCalledTimes(2)
    expect(startCapture.mock.calls[0]?.[1]).toEqual({ kind: 'microphone', deviceId: 'mic-1' })
    expect(startCapture.mock.calls[1]?.[1]).toEqual({ kind: 'display' })
    expect(h.view.start).toHaveBeenCalledWith({ provider: 'xai', language: 'zh', sources: { mic: true, others: true }, headphonesDetected: true })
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
    fireEvent.click(h.rendered.getByRole('checkbox', { name: en.mic }))
    fireEvent.change(h.rendered.getByRole('combobox', { name: en.others }), { target: { value: 'device' } })
    await waitFor(() => { expect(h.rendered.getByRole('combobox', { name: en.othersDevice })).toBeTruthy() })
    fireEvent.change(h.rendered.getByRole('combobox', { name: en.othersDevice }), { target: { value: 'mic-1' } })
    fireEvent.click(h.rendered.getByRole('button', { name: en.start }))
    await waitFor(() => { expect(h.view.start).toHaveBeenCalledOnce() })
    expect(startCapture.mock.calls[0]?.[1]).toEqual({ kind: 'device', deviceId: 'mic-1' })
    expect(h.view.start).toHaveBeenCalledWith({ provider: 'assemblyai', language: 'en', sources: { mic: false, others: true }, headphonesDetected: true })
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

  it('starts without a language when automatic detection is chosen', async () => {
    startCapture.mockResolvedValue({ level: createSnapshotStore(0), stop: vi.fn() })
    const h = mount({ environment: { providers: environment.providers, defaultProvider: environment.defaultProvider } })
    fireEvent.click(h.rendered.getByRole('checkbox', { name: en.others }))
    fireEvent.click(h.rendered.getByRole('button', { name: en.start }))
    await waitFor(() => { expect(h.view.start).toHaveBeenCalledWith({ provider: 'assemblyai', sources: { mic: true, others: false }, headphonesDetected: true }) })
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
    expect(loading.rendered.queryByText(en.keys)).toBeNull()
  })

  it('describes provider keys, stores a pasted key, and reports a refused write', async () => {
    const describe = vi.fn(async (ref: string) => (ref === 'XAI_API_KEY' ? { configured: true, writable: false } : { configured: false, writable: true }))
    const h = mount({}, { describe })
    await waitFor(() => { expect(h.rendered.getByText(en.keyConfigured)).toBeTruthy() })
    const input = h.rendered.getByPlaceholderText(en.keyPlaceholder.replace('{ref}', 'ASSEMBLYAI_API_KEY'))
    fireEvent.change(input, { target: { value: ' sk-1 ' } })
    fireEvent.click(h.rendered.getAllByRole('button', { name: en.keySave })[0] as HTMLElement)
    await waitFor(() => { expect(h.store).toHaveBeenCalledWith('ASSEMBLYAI_API_KEY', 'sk-1') })
    await waitFor(() => { expect(h.rendered.getByText(en.keySaved)).toBeTruthy() })
    expect((input as HTMLInputElement).value).toBe('')
    h.store.mockResolvedValueOnce('refused')
    fireEvent.change(input, { target: { value: 'sk-2' } })
    fireEvent.click(h.rendered.getAllByRole('button', { name: en.keySave })[0] as HTMLElement)
    await waitFor(() => { expect(h.rendered.getByText(en.keyFailed.replace('{message}', 'refused'))).toBeTruthy() })
    expect((h.rendered.getByPlaceholderText(en.keyPlaceholder.replace('{ref}', 'XAI_API_KEY')) as HTMLInputElement).disabled).toBe(true)
    cleanup()
    const empty = mount({ environment: { providers: [], defaultProvider: '' } })
    expect(empty.rendered.queryByText(en.keys)).toBeNull()
    expect((empty.rendered.getByRole('button', { name: en.start }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('sends headphonesDetected and hides voice enrollment until headphones are unchecked and a voiceprint provider exists', async () => {
    startCapture.mockResolvedValue({ level: createSnapshotStore(0), stop: vi.fn() })
    const withoutVoiceprint = mount()
    expect(withoutVoiceprint.rendered.queryByText(en.enrollTitle)).toBeNull()
    fireEvent.click(withoutVoiceprint.rendered.getByRole('checkbox', { name: en.headphones }))
    expect(withoutVoiceprint.rendered.queryByText(en.enrollTitle)).toBeNull()
    cleanup()

    const withVoiceprint = mount({ environment: { ...environment, voiceprintProviderId: 'camplusplus' } })
    expect(withVoiceprint.rendered.queryByText(en.enrollTitle)).toBeNull()
    fireEvent.click(withVoiceprint.rendered.getByRole('checkbox', { name: en.headphones }))
    expect(withVoiceprint.rendered.getByText(en.enrollTitle)).toBeTruthy()
    fireEvent.click(withVoiceprint.rendered.getByRole('button', { name: en.start }))
    await waitFor(() => { expect(withVoiceprint.view.start).toHaveBeenCalledWith({ provider: 'assemblyai', language: 'en', sources: { mic: true, others: true }, headphonesDetected: false }) })
  })

  it('leaves enrollment status unknown when the initial voiceEnrolled check fails', async () => {
    const h = mount({ environment: { ...environment, voiceprintProviderId: 'camplusplus' } })
    h.view.voiceEnrolled.mockRejectedValueOnce(new Error('offline'))
    fireEvent.click(h.rendered.getByRole('checkbox', { name: en.headphones }))
    await waitFor(() => { expect(h.rendered.getByText(en.enrollTitle)).toBeTruthy() })
    expect(h.rendered.queryByText(en.enrolled)).toBeNull()
    expect(h.rendered.queryByText(en.notEnrolled)).toBeNull()
  })

  it('reports a page without media services without calling startCapture', async () => {
    const h = mount(
      { environment: { ...environment, voiceprintProviderId: 'camplusplus' } },
      { voiceEnrolled: false, browser: () => { throw new CaptureError('unavailable') } },
    )
    fireEvent.click(h.rendered.getByRole('checkbox', { name: en.headphones }))
    fireEvent.click(h.rendered.getByRole('button', { name: en.enrollButton }))
    await waitFor(() => { expect(h.rendered.getByText(en.enrollFailed.replace('{message}', en.captureUnavailable))).toBeTruthy() })
    expect(startCapture).not.toHaveBeenCalled()
  })

  it('drops a voiceEnrolled answer that arrives after the section unmounts', async () => {
    const settled = Promise.withResolvers<boolean>()
    const h = mount({ environment: { ...environment, voiceprintProviderId: 'camplusplus' } }, { voiceEnrolled: false, enrollVoice: () => Promise.reject(new Error('unused')) })
    h.view.voiceEnrolled.mockReturnValueOnce(settled.promise)
    fireEvent.click(h.rendered.getByRole('checkbox', { name: en.headphones }))
    h.rendered.unmount()
    await act(async () => { settled.resolve(true) })
  })

  it('records a reference clip and enrolls it, reporting the resulting status', async () => {
    startCapture.mockImplementation(async (_browser: unknown, _source: unknown, onFrame: (frame: ArrayBuffer) => void) => {
      for (let i = 0; i < 120; i += 1) onFrame(new ArrayBuffer(4))
      return { level: createSnapshotStore(0), stop: vi.fn() }
    })
    const h = mount({ environment: { ...environment, voiceprintProviderId: 'camplusplus' } }, { voiceEnrolled: false })
    fireEvent.click(h.rendered.getByRole('checkbox', { name: en.headphones }))
    await waitFor(() => { expect(h.rendered.getByText(en.notEnrolled)).toBeTruthy() })
    fireEvent.click(h.rendered.getByRole('button', { name: en.enrollButton }))
    await waitFor(() => { expect(h.view.enrollVoice).toHaveBeenCalledWith('camplusplus', expect.any(String)) })
    await waitFor(() => { expect(h.rendered.getByText(en.enrollDone)).toBeTruthy() })
    expect(h.rendered.getByText(en.enrolled)).toBeTruthy()
    expect(h.rendered.getByRole('button', { name: en.enrollAgain })).toBeTruthy()
  })

  it('shows the bilingual reading passage and counts recorded seconds', async () => {
    let deliver!: (frame: ArrayBuffer) => void
    startCapture.mockImplementation(async (_browser: unknown, _source: unknown, onFrame: (frame: ArrayBuffer) => void) => {
      deliver = onFrame
      return { level: createSnapshotStore(0), stop: vi.fn() }
    })
    const h = mount({ environment: { ...environment, voiceprintProviderId: 'camplusplus' } }, { voiceEnrolled: false })
    fireEvent.click(h.rendered.getByRole('checkbox', { name: en.headphones }))
    expect(h.rendered.getByText(en.enrollScript)).toBeTruthy()
    fireEvent.click(h.rendered.getByRole('button', { name: en.enrollButton }))
    await waitFor(() => { expect(startCapture).toHaveBeenCalledOnce() })
    act(() => { for (let i = 0; i < 10; i += 1) deliver(new ArrayBuffer(4)) })
    expect(h.rendered.getByRole('button', { name: en.enrollRecording.replace('{seconds}', '1').replace('{total}', '12') })).toBeTruthy()
    act(() => { for (let i = 0; i < 110; i += 1) deliver(new ArrayBuffer(4)) })
    await waitFor(() => { expect(h.view.enrollVoice).toHaveBeenCalledOnce() })
  })

  it('reports a mic-capture failure without calling enrollVoice', async () => {
    startCapture.mockRejectedValueOnce(new CaptureError('permission'))
    const h = mount({ environment: { ...environment, voiceprintProviderId: 'camplusplus' } }, { voiceEnrolled: false })
    fireEvent.click(h.rendered.getByRole('checkbox', { name: en.headphones }))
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
    const h = mount({ environment: { ...environment, voiceprintProviderId: 'camplusplus' } }, { voiceEnrolled: false })
    fireEvent.click(h.rendered.getByRole('checkbox', { name: en.headphones }))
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
      { voiceEnrolled: false, enrollVoice: () => Promise.reject(new Error('no voiceprint seam')) },
    )
    fireEvent.click(h.rendered.getByRole('checkbox', { name: en.headphones }))
    await waitFor(() => { expect(h.rendered.getByText(en.notEnrolled)).toBeTruthy() })
    fireEvent.click(h.rendered.getByRole('button', { name: en.enrollButton }))
    await waitFor(() => { expect(h.rendered.getByText(en.enrollFailed.replace('{message}', 'no voiceprint seam'))).toBeTruthy() })
    expect(h.rendered.getByText(en.notEnrolled)).toBeTruthy()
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
