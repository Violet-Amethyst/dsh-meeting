/** The browser side of the audio uplink: one binary WebSocket per meeting source. */
import type { MeetingId, MeetingSource } from '../types.ts'

/** Path the Host registers for audio upgrades; spelled here so the client bundle carries no Host import. */
export const MEETING_AUDIO_PATH = '/api/meeting.audio'

/** Observable connection state of one uplink. */
export type AudioUplinkPhase = 'connecting' | 'open' | 'closed'

/** Bounds and hooks for one uplink. */
export interface AudioUplinkOptions {
  readonly sessionId: string
  readonly meetingId: MeetingId
  readonly source: MeetingSource
  /** Frames are dropped while the socket holds more than this many unsent bytes, so audio stays real-time. */
  readonly maxBufferedBytes: number
  /** Called on every phase change; `reason` names why the socket closed. */
  readonly onPhase: (phase: AudioUplinkPhase, reason?: string) => void
}

/**
 * Build the uplink URL for the page's origin.
 * @param origin - `location.origin` or the transport base.
 * @param options - address parts.
 * @returns a `ws(s)://` URL.
 */
export function audioUplinkUrl(origin: string, options: Pick<AudioUplinkOptions, 'sessionId' | 'meetingId' | 'source'>): string {
  const url = new URL(MEETING_AUDIO_PATH, origin)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  url.searchParams.set('sessionId', options.sessionId)
  url.searchParams.set('meetingId', options.meetingId)
  url.searchParams.set('source', options.source)
  return url.href
}

/** One open uplink; frames sent before the socket opens are dropped, as are frames the socket cannot drain. */
export class AudioUplinkSocket {
  private readonly socket: WebSocket
  private phase: AudioUplinkPhase = 'connecting'
  /** Frames dropped for backpressure or before the socket opened. */
  dropped = 0

  /**
   * @param url - uplink URL from {@link audioUplinkUrl}.
   * @param options - bounds and phase observer.
   * @param connect - socket factory; the default is the page's `WebSocket`.
   */
  constructor(
    url: string,
    private readonly options: AudioUplinkOptions,
    connect: (url: string) => WebSocket = target => new WebSocket(target),
  ) {
    this.socket = connect(url)
    this.socket.binaryType = 'arraybuffer'
    this.socket.addEventListener('open', () => { this.phase = 'open'; options.onPhase('open') })
    this.socket.addEventListener('close', (event) => {
      if (this.phase === 'closed') return
      this.phase = 'closed'
      options.onPhase('closed', event.reason === '' ? String(event.code) : event.reason)
    })
  }

  /**
   * Send one PCM16 frame or drop it when the socket is not open or is backed up.
   * @param pcm16 - mono 16 kHz PCM16 samples.
   */
  send(pcm16: ArrayBuffer): void {
    if (this.phase !== 'open' || this.socket.bufferedAmount > this.options.maxBufferedBytes) {
      this.dropped += 1
      return
    }
    this.socket.send(pcm16)
  }

  /** Close the socket; further sends are dropped. */
  close(): void {
    if (this.phase === 'closed') return
    this.phase = 'closed'
    this.socket.close(1000, 'capture stopped')
    this.options.onPhase('closed', 'capture stopped')
  }
}
