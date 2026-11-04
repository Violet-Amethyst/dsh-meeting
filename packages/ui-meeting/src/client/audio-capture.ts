/**
 * Browser audio capture: a microphone or input device through `getUserMedia`,
 * or a shared tab/screen through `getDisplayMedia`, resampled to 16 kHz by a
 * dedicated AudioContext and cut into PCM16 frames by the worklet.
 */
import { createSnapshotStore, type SnapshotStore } from '@deepseek-ai/dsh-client-store'
import { PCM_WORKLET_NAME, pcmWorkletSource } from './pcm-worklet.ts'

/** Where a capture's audio comes from. */
export type CaptureSource =
  | { readonly kind: 'microphone'; readonly deviceId?: string }
  | { readonly kind: 'device'; readonly deviceId: string }
  | { readonly kind: 'display' }

/** Browser services the capture uses; tests supply fakes. */
export interface CaptureBrowser {
  readonly mediaDevices: Pick<MediaDevices, 'getUserMedia' | 'getDisplayMedia' | 'enumerateDevices'>
  readonly createContext: () => AudioContext
  /** Present only when the desktop host supplies its audio-only bridge. */
  readonly nativeAudio?: NativeAudio
}

/** Desktop-owned device access; keys, ASR and meeting state never cross this interface. */
interface NativeAudio {
  readonly version: 1
  /** Start a system-default source and return its idempotent stop handle. */
  start(source: 'microphone' | 'system', onFrame: (pcm: ArrayBuffer) => void, onEnded: () => void): Promise<{ stop(): void }>
}

/** One running capture. */
export interface AudioCapture {
  /** Latest frame's RMS level in 0–1, for meters. */
  readonly level: SnapshotStore<number>
  /** Stop the tracks and release the audio graph; idempotent. */
  stop(): void
}

/** Why a capture could not start; the UI translates the code. */
export class CaptureError extends Error {
  /**
   * @param code - `permission` (denied or dismissed), `noAudio` (display share without audio), `unavailable` (API missing).
   * @param cause - browser error.
   */
  constructor(readonly code: 'permission' | 'noAudio' | 'unavailable', cause?: unknown) {
    super(code, cause === undefined ? undefined : { cause })
    this.name = 'CaptureError'
  }
}

/** Audio input devices the browser exposes; labels are blank until a permission is granted. */
export interface InputDevice {
  readonly deviceId: string
  readonly label: string
}

/**
 * The page's own media services.
 * @returns the browser's `mediaDevices` and a 16 kHz `AudioContext` factory.
 * @throws {CaptureError} `unavailable` when the page exposes no media devices.
 */
export function pageBrowser(): CaptureBrowser {
  const nativeAudio = (globalThis as { dshDesktopAudio?: NativeAudio }).dshDesktopAudio
  const mediaDevices = (globalThis as { navigator?: { mediaDevices?: CaptureBrowser['mediaDevices'] } }).navigator?.mediaDevices
  if (mediaDevices === undefined && nativeAudio === undefined) throw new CaptureError('unavailable')
  return {
    mediaDevices: mediaDevices ?? {
      enumerateDevices: () => Promise.resolve([]),
      getUserMedia: () => Promise.reject(new CaptureError('unavailable')),
      getDisplayMedia: () => Promise.reject(new CaptureError('unavailable')),
    },
    createContext: () => new AudioContext({ sampleRate: 16_000 }),
    ...nativeAudio === undefined ? {} : { nativeAudio },
  }
}

/**
 * List audio input devices.
 * @param browser - media services.
 * @returns devices with the browser's labels, numbered when labels are withheld.
 */
export async function listInputDevices(browser: CaptureBrowser): Promise<InputDevice[]> {
  const devices = await browser.mediaDevices.enumerateDevices()
  return devices
    .filter(device => device.kind === 'audioinput')
    .map((device, index) => ({ deviceId: device.deviceId, label: device.label === '' ? `#${String(index + 1)}` : device.label }))
}

async function openStream(browser: CaptureBrowser, source: CaptureSource): Promise<MediaStream> {
  try {
    if (source.kind === 'display') {
      const stream = await browser.mediaDevices.getDisplayMedia({ video: true, audio: true })
      if (stream.getAudioTracks().length === 0) {
        for (const track of stream.getTracks()) track.stop()
        throw new CaptureError('noAudio')
      }
      return stream
    }
    const microphone = source.kind === 'microphone'
    return await browser.mediaDevices.getUserMedia({
      audio: {
        ...source.deviceId === undefined ? {} : { deviceId: { exact: source.deviceId } },
        channelCount: 1,
        echoCancellation: microphone,
        noiseSuppression: microphone,
        autoGainControl: microphone,
      },
    })
  } catch (error) {
    if (error instanceof CaptureError) throw error
    throw new CaptureError('permission', error)
  }
}

/**
 * Start capturing one source into 100 ms PCM16 frames.
 * @param browser - media services.
 * @param source - what to capture.
 * @param onFrame - receives each frame's transferred buffer.
 * @param onEnded - called once when the browser ends the capture (the user stopped sharing or unplugged the device).
 * @returns the running capture.
 */
export async function startCapture(
  browser: CaptureBrowser,
  source: CaptureSource,
  onFrame: (pcm16: ArrayBuffer) => void,
  onEnded: () => void,
): Promise<AudioCapture> {
  if (browser.nativeAudio !== undefined && (source.kind === 'display' || (source.kind === 'microphone' && source.deviceId === undefined))) {
    const level = createSnapshotStore(0)
    let stopped = false
    const running = await browser.nativeAudio.start(source.kind === 'display' ? 'system' : 'microphone', (frame) => {
      if (stopped) return
      level.set(rms(new Int16Array(frame)))
      onFrame(frame)
    }, () => { if (!stopped) { stopped = true; onEnded() } })
    return { level, stop: () => { if (!stopped) { stopped = true; running.stop() } } }
  }
  const stream = await openStream(browser, source)
  const level = createSnapshotStore(0)
  let context: AudioContext | undefined
  let node: AudioWorkletNode | undefined
  let stopped = false
  const stop = (): void => {
    if (stopped) return
    stopped = true
    for (const track of stream.getTracks()) track.stop()
    if (node !== undefined) node.port.onmessage = null
    for (const track of stream.getTracks()) track.removeEventListener('ended', ended)
    void context?.close().catch(() => { /* Tracks are already released if the browser rejects graph cleanup. */ })
  }
  const ended = (): void => { if (!stopped) { stop(); onEnded() } }
  try {
    context = browser.createContext()
    const url = URL.createObjectURL(new Blob([pcmWorkletSource()], { type: 'text/javascript' }))
    try {
      await context.audioWorklet.addModule(url)
    } finally {
      URL.revokeObjectURL(url)
    }
    node = new AudioWorkletNode(context, PCM_WORKLET_NAME, { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] })
    node.port.onmessage = (message: MessageEvent<ArrayBuffer>) => {
      if (stopped) return
      level.set(rms(new Int16Array(message.data)))
      onFrame(message.data)
    }
    // A worklet only runs while connected towards the destination; the silent gain keeps the page quiet.
    const silence = context.createGain()
    silence.gain.value = 0
    context.createMediaStreamSource(stream).connect(node)
    node.connect(silence)
    silence.connect(context.destination)
    for (const track of stream.getTracks()) {
      track.addEventListener('ended', ended, { once: true })
    }
    await context.resume()
  } catch (error) {
    stop()
    throw error
  }
  return { level, stop }
}

function rms(samples: Int16Array): number {
  if (samples.length === 0) return 0
  let sum = 0
  for (const sample of samples) sum += (sample / 0x8000) ** 2
  return Math.sqrt(sum / samples.length)
}
