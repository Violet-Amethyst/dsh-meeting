// @vitest-environment jsdom
/** Desktop bridge routing without devices, Tauri permissions or provider credentials. */
import { afterEach, expect, it, vi } from 'vitest'
import { pageBrowser, startCapture, type CaptureBrowser } from '../src/client/audio-capture.ts'

afterEach(() => { vi.unstubAllGlobals() })

it('routes system and default microphone to native audio, meters PCM and stops once', async () => {
  const stop = vi.fn()
  let frame: (pcm: ArrayBuffer) => void = () => {}
  let ended: () => void = () => {}
  const start = vi.fn<NonNullable<CaptureBrowser['nativeAudio']>['start']>(async (_source, onFrame, onEnded) => { frame = onFrame; ended = onEnded; return { stop } })
  const nativeAudio: NonNullable<CaptureBrowser['nativeAudio']> = {
    version: 1,
    start,
  }
  vi.stubGlobal('navigator', { mediaDevices: {} })
  vi.stubGlobal('dshDesktopAudio', nativeAudio)
  const browser = pageBrowser()
  expect(browser.nativeAudio).toBe(nativeAudio)
  const receive = vi.fn()
  const onEnded = vi.fn()
  const capture = await startCapture(browser, { kind: 'display' }, receive, onEnded)
  const pcm = new Int16Array([16384, -16384]).buffer
  frame(pcm)
  expect(receive).toHaveBeenCalledWith(pcm)
  expect(capture.level.getSnapshot()).toBe(0.5)
  capture.stop(); capture.stop(); frame(pcm); ended()
  expect(stop).toHaveBeenCalledTimes(1)
  expect(receive).toHaveBeenCalledTimes(1)
  expect(onEnded).not.toHaveBeenCalled()
  const mic = await startCapture(browser, { kind: 'microphone' }, receive, onEnded)
  expect(start).toHaveBeenLastCalledWith('microphone', expect.any(Function), expect.any(Function))
  ended(); ended(); mic.stop(); frame(pcm)
  expect(onEnded).toHaveBeenCalledTimes(1)
  expect(stop).toHaveBeenCalledTimes(1)
})

it('does not silently capture a different source after a native permission failure', async () => {
  const browser: CaptureBrowser = {
    mediaDevices: { getUserMedia: vi.fn(), getDisplayMedia: vi.fn(), enumerateDevices: vi.fn() },
    createContext: vi.fn(),
    nativeAudio: { version: 1, start: vi.fn(async () => { throw new Error('denied') }) },
  }
  await expect(startCapture(browser, { kind: 'display' }, vi.fn(), vi.fn())).rejects.toThrow('denied')
  expect(browser.mediaDevices.getDisplayMedia).not.toHaveBeenCalled()
})

it('preserves the native permission category both when capture starts and when it ends', async () => {
  let ended: (error?: unknown) => void = () => {}
  const browser: CaptureBrowser = {
    mediaDevices: { getUserMedia: vi.fn(), getDisplayMedia: vi.fn(), enumerateDevices: vi.fn() },
    createContext: vi.fn(),
    nativeAudio: {
      version: 1,
      start: vi.fn<NonNullable<CaptureBrowser['nativeAudio']>['start']>()
        .mockRejectedValueOnce('[system-audio-permission] Permission denied')
        .mockImplementationOnce(async (_source, _frame, onEnded) => {
          ended = onEnded
          return { stop: vi.fn() }
        }),
    },
  }
  const onEnded = vi.fn()
  await expect(startCapture(browser, { kind: 'display' }, vi.fn(), onEnded))
    .rejects.toMatchObject({ code: 'system-audio-permission' })
  const capture = await startCapture(browser, { kind: 'display' }, vi.fn(), onEnded)
  ended(new Error('[screen-recording-permission] Permission revoked'))
  ended(new Error('Capture stopped again'))
  expect(onEnded).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ code: 'screen-recording-permission' }))
  expect(browser.mediaDevices.getDisplayMedia).not.toHaveBeenCalled()
  capture.stop()
})

it('does not open a browser screen picker when the desktop audio bridge is missing', async () => {
  const getDisplayMedia = vi.fn()
  vi.stubGlobal('navigator', { mediaDevices: { getDisplayMedia } })
  vi.stubGlobal('__TAURI_INTERNALS__', { invoke: vi.fn() })
  await expect(startCapture(pageBrowser(), { kind: 'display' }, vi.fn(), vi.fn()))
    .rejects.toMatchObject({ code: 'desktop-audio-unavailable' })
  expect(getDisplayMedia).not.toHaveBeenCalled()
})

it('uses native default sources even when WebKit exposes no mediaDevices', async () => {
  vi.stubGlobal('navigator', {})
  vi.stubGlobal('dshDesktopAudio', { version: 1, start: vi.fn(async () => ({ stop: vi.fn() })) })
  const browser = pageBrowser()
  expect(await browser.mediaDevices.enumerateDevices()).toEqual([])
  await expect(browser.mediaDevices.getUserMedia({ audio: true })).rejects.toThrow('unavailable')
  await expect(browser.mediaDevices.getDisplayMedia({ audio: true })).rejects.toThrow('unavailable')
  const running = await startCapture(browser, { kind: 'microphone' }, vi.fn(), vi.fn())
  running.stop()
})
