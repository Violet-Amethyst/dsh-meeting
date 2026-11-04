// @vitest-environment jsdom
/** Browser capture against fake media devices and a fake AudioContext. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CaptureError, listInputDevices, pageBrowser, startCapture, type CaptureBrowser } from '../src/client/audio-capture.ts'
import { PCM_FRAME_SAMPLES, PCM_WORKLET_NAME, pcmWorklet, pcmWorkletSource } from '../src/client/pcm-worklet.ts'

class FakeTrack extends EventTarget {
  stopped = false
  constructor(readonly kind: 'audio' | 'video') { super() }
  stop(): void { this.stopped = true }
  end(): void { this.dispatchEvent(new Event('ended')) }
}

class FakeStream {
  constructor(readonly tracks: FakeTrack[]) {}
  getTracks(): FakeTrack[] { return this.tracks }
  getAudioTracks(): FakeTrack[] { return this.tracks.filter(track => track.kind === 'audio') }
  getVideoTracks(): FakeTrack[] { return this.tracks.filter(track => track.kind === 'video') }
  removeTrack(track: FakeTrack): void { this.tracks.splice(this.tracks.indexOf(track), 1) }
}

interface FakeNode { port: { onmessage: ((message: MessageEvent<ArrayBuffer>) => void) | null }; connect: ReturnType<typeof vi.fn> }

interface FakeOptions {
  display?: FakeStream | Error
  user?: FakeStream | Error
  devices?: MediaDeviceInfo[]
  addModule?: () => Promise<void>
  close?: () => Promise<void>
}

function fakeBrowser(options: FakeOptions = {}) {
  const modules: string[] = []
  const nodes: FakeNode[] = []
  const contexts: { closed: boolean }[] = []
  const requests: unknown[] = []
  const created = (): AudioContext => {
    const context = { closed: false }
    contexts.push(context)
    return {
      audioWorklet: { addModule: async (url: string) => { modules.push(url); await options.addModule?.() } },
      createGain: () => ({ gain: { value: 1 }, connect: vi.fn() }),
      createMediaStreamSource: () => ({ connect: vi.fn() }),
      destination: {},
      close: () => { context.closed = true; return options.close?.() ?? Promise.resolve() },
      resume: () => Promise.resolve(),
    } as unknown as AudioContext
  }
  const OriginalNode = (globalThis as { AudioWorkletNode?: unknown }).AudioWorkletNode
  ;(globalThis as { AudioWorkletNode?: unknown }).AudioWorkletNode = class {
    port = { onmessage: null }
    connect = vi.fn()
    constructor(_context: unknown, name: string) { expect(name).toBe(PCM_WORKLET_NAME); nodes.push(this) }
  }
  const browser: CaptureBrowser = {
    mediaDevices: {
      getDisplayMedia: (constraints: unknown) => {
        requests.push(constraints)
        if (options.display instanceof Error) return Promise.reject(options.display)
        return Promise.resolve(options.display as unknown as MediaStream)
      },
      getUserMedia: (constraints: unknown) => {
        requests.push(constraints)
        return options.user instanceof Error ? Promise.reject(options.user) : Promise.resolve(options.user as unknown as MediaStream)
      },
      enumerateDevices: () => Promise.resolve(options.devices ?? []),
    },
    createContext: created,
  }
  const restore = (): void => { (globalThis as { AudioWorkletNode?: unknown }).AudioWorkletNode = OriginalNode }
  return { browser, modules, nodes, contexts, requests, restore }
}

afterEach(() => { vi.restoreAllMocks() })

describe('pcmWorklet', () => {
  it('registers a processor that posts 100 ms PCM16 frames from the first channel', () => {
    const posted: ArrayBuffer[] = []
    const registered: { name: string; processor: new () => { process(inputs: Float32Array[][]): boolean } }[] = []
    class Base { port = { postMessage: (frame: ArrayBuffer) => { posted.push(frame) } } }
    const scope = globalThis as { AudioWorkletProcessor?: unknown; registerProcessor?: unknown }
    scope.AudioWorkletProcessor = Base
    scope.registerProcessor = (name: string, processor: never) => { registered.push({ name, processor }) }
    try {
      pcmWorklet()
      expect(registered[0]?.name).toBe(PCM_WORKLET_NAME)
      const processor = new (registered[0] as NonNullable<typeof registered[0]>).processor()
      expect(processor.process([])).toBe(true)
      const block = new Float32Array(PCM_FRAME_SAMPLES / 2).fill(0.5)
      block[0] = 2
      block[1] = -2
      expect(processor.process([[block]])).toBe(true)
      expect(posted).toHaveLength(0)
      processor.process([[block]])
      expect(posted).toHaveLength(1)
      const samples = new Int16Array(posted[0] as ArrayBuffer)
      expect(samples).toHaveLength(PCM_FRAME_SAMPLES)
      expect(samples[0]).toBe(0x7fff)
      expect(samples[1]).toBe(-0x8000)
      expect(samples[2]).toBe(Math.trunc(0.5 * 0x7fff))
    } finally {
      delete scope.AudioWorkletProcessor
      delete scope.registerProcessor
    }
    expect(pcmWorkletSource()).toContain('registerProcessor')
  })
})

describe('listInputDevices', () => {
  it('keeps audio inputs and numbers blank labels', async () => {
    const { browser } = fakeBrowser({ devices: [
      { kind: 'audioinput', deviceId: 'a', label: 'Mic A' }, { kind: 'videoinput', deviceId: 'v', label: 'Cam' }, { kind: 'audioinput', deviceId: 'b', label: '' },
    ] as MediaDeviceInfo[] })
    expect(await listInputDevices(browser)).toEqual([{ deviceId: 'a', label: 'Mic A' }, { deviceId: 'b', label: '#2' }])
  })
})

describe('startCapture', () => {
  it('ignores queued frame and ended callbacks after stop even when closing the context rejects', async () => {
    const track = new FakeTrack('audio')
    const fake = fakeBrowser({ user: new FakeStream([track]), close: () => Promise.reject(new Error('already closed')) })
    const listener = vi.spyOn(track, 'addEventListener')
    try {
      const onFrame = vi.fn()
      const onEnded = vi.fn()
      const capture = await startCapture(fake.browser, { kind: 'microphone' }, onFrame, onEnded)
      const message = fake.nodes[0]!.port.onmessage!
      const ended = listener.mock.calls[0]![1] as EventListener
      capture.stop()
      message({ data: new ArrayBuffer(4) } as MessageEvent<ArrayBuffer>)
      ended(new Event('ended'))
      await Promise.resolve()
      expect(onFrame).not.toHaveBeenCalled()
      expect(onEnded).not.toHaveBeenCalled()
      expect(track.stopped).toBe(true)
    } finally { fake.restore() }
  })
  it('releases acquired tracks when AudioContext construction fails', async () => {
    const track = new FakeTrack('audio')
    const fake = fakeBrowser({ user: new FakeStream([track]) })
    try {
      await expect(startCapture({ ...fake.browser, createContext: () => { throw new Error('context unavailable') } }, { kind: 'microphone' }, () => {}, () => {})).rejects.toThrow('context unavailable')
      expect(track.stopped).toBe(true)
    } finally { fake.restore() }
  })
  it('captures a microphone with processing enabled, reports levels, and stops the graph once', async () => {
    const stream = new FakeStream([new FakeTrack('audio')])
    const fake = fakeBrowser({ user: stream })
    try {
      const frames: number[] = []
      const ended = vi.fn()
      const capture = await startCapture(fake.browser, { kind: 'microphone', deviceId: 'a' }, (frame) => { frames.push(frame.byteLength) }, ended)
      expect(fake.requests[0]).toEqual({ audio: { deviceId: { exact: 'a' }, channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
      expect(fake.modules[0]).toMatch(/^blob:/u)
      const node = fake.nodes[0] as FakeNode
      const loud = new Int16Array(4).fill(0x4000)
      node.port.onmessage?.({ data: loud.buffer } as MessageEvent<ArrayBuffer>)
      expect(frames).toEqual([8])
      expect(capture.level.getSnapshot()).toBeCloseTo(0.5, 5)
      node.port.onmessage?.({ data: new ArrayBuffer(0) } as MessageEvent<ArrayBuffer>)
      expect(capture.level.getSnapshot()).toBe(0)
      capture.stop()
      capture.stop()
      node.port.onmessage?.({ data: loud.buffer } as MessageEvent<ArrayBuffer>)
      expect(frames).toEqual([8, 0])
      expect(stream.tracks[0]?.stopped).toBe(true)
      expect(fake.contexts[0]?.closed).toBe(true)
      stream.tracks[0]?.end()
      expect(ended).not.toHaveBeenCalled()
    } finally { fake.restore() }
  })

  it('captures a device without processing and retains display video until the share ends', async () => {
    const device = fakeBrowser({ user: new FakeStream([new FakeTrack('audio')]) })
    try {
      await startCapture(device.browser, { kind: 'device', deviceId: 'v' }, () => {}, () => {})
      expect(device.requests[0]).toEqual({ audio: { deviceId: { exact: 'v' }, channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
    } finally { device.restore() }
    const video = new FakeTrack('video')
    const shared = new FakeStream([video, new FakeTrack('audio')])
    const display = fakeBrowser({ display: shared })
    try {
      const ended = vi.fn()
      const capture = await startCapture(display.browser, { kind: 'display' }, () => {}, ended)
      expect(display.requests[0]).toEqual({ video: true, audio: true })
      expect(video.stopped).toBe(false)
      expect(shared.tracks).toHaveLength(2)
      shared.tracks[0]?.end()
      expect(ended).toHaveBeenCalledOnce()
      expect(display.contexts[0]?.closed).toBe(true)
      expect(video.stopped).toBe(true)
      capture.stop()
      shared.tracks[0]?.end()
      expect(ended).toHaveBeenCalledOnce()
    } finally { display.restore() }
  })

  it('maps refusals to capture errors and releases the graph when the worklet fails to load', async () => {
    const denied = fakeBrowser({ user: new Error('NotAllowedError') })
    try {
      await expect(startCapture(denied.browser, { kind: 'microphone' }, () => {}, () => {})).rejects.toMatchObject({ code: 'permission' })
    } finally { denied.restore() }
    const silent = fakeBrowser({ display: new FakeStream([new FakeTrack('video')]) })
    try {
      await expect(startCapture(silent.browser, { kind: 'display' }, () => {}, () => {})).rejects.toMatchObject({ code: 'noAudio' })
    } finally { silent.restore() }
    const stream = new FakeStream([new FakeTrack('audio')])
    const broken = fakeBrowser({ user: stream, addModule: () => Promise.reject(new Error('no worklet')) })
    try {
      await expect(startCapture(broken.browser, { kind: 'microphone' }, () => {}, () => {})).rejects.toThrow('no worklet')
      expect(stream.tracks[0]?.stopped).toBe(true)
      expect(broken.contexts[0]?.closed).toBe(true)
    } finally { broken.restore() }
  })

  it('reads the page media services or reports them unavailable', () => {
    const navigator = globalThis.navigator as { mediaDevices?: unknown }
    const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
    Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true })
    try {
      expect(() => pageBrowser()).toThrow(CaptureError)
      Object.defineProperty(globalThis, 'navigator', { value: { mediaDevices: { enumerateDevices: () => Promise.resolve([]) } }, configurable: true })
      const browser = pageBrowser()
      expect(typeof browser.mediaDevices.enumerateDevices).toBe('function')
      ;(globalThis as { AudioContext?: unknown }).AudioContext = class { constructor(readonly options: unknown) {} }
      expect((browser.createContext() as unknown as { options: unknown }).options).toEqual({ sampleRate: 16_000 })
      delete (globalThis as { AudioContext?: unknown }).AudioContext
    } finally {
      if (original !== undefined) Object.defineProperty(globalThis, 'navigator', original)
      void navigator
    }
  })
})
