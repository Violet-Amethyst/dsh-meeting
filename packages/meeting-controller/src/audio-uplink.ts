/**
 * The browser→Host audio channel: one WebSocket per meeting source carrying
 * binary PCM16 frames. Audio is accepted only for a meeting that is recording;
 * every other socket is closed before a byte reaches a provider.
 */
import type { IncomingMessage } from 'node:http'
import type { Duplex } from 'node:stream'
import { WebSocketServer, type WebSocket } from 'ws'
import type { MeetingId, MeetingSource } from './types.ts'

/** Upgrade path registered on the web server. */
export const MEETING_AUDIO_PATH = '/api/meeting.audio'

/** Where one socket's audio goes, resolved once at upgrade time. */
export interface AudioSink {
  /** @param pcm16 - one binary frame from the browser. */
  write(pcm16: Uint8Array): void
}

/** Query parameters the browser sends when opening the uplink. */
export interface AudioUplinkAddress {
  readonly sessionId: string
  readonly meetingId: MeetingId
  readonly source: MeetingSource
}

/** Close codes sent to the browser; 1008 also carries the refusal reason. */
export const AUDIO_CLOSE = {
  notRecording: 1008,
  textFrame: 1003,
  stopped: 1000,
} as const

/**
 * Parse the uplink address; an address missing any part is refused.
 * @param url - request URL with query string.
 * @returns the address, or undefined when malformed.
 */
export function parseAudioAddress(url: string | undefined): AudioUplinkAddress | undefined {
  const query = new URL(url ?? '/', 'http://localhost').searchParams
  const sessionId = query.get('sessionId')
  const meetingId = query.get('meetingId')
  const source = query.get('source')
  if (sessionId === null || sessionId.length === 0 || meetingId === null || meetingId.length === 0) return undefined
  if (source !== 'mic' && source !== 'others') return undefined
  return { sessionId, meetingId: meetingId as MeetingId, source }
}

/** Owns the ws server and the open uplink sockets. */
export class AudioUplink {
  private readonly server: WebSocketServer
  private readonly sockets = new Map<WebSocket, AudioUplinkAddress>()
  private closing: Promise<void> | undefined

  /**
   * @param maxFrameBytes - largest accepted binary frame.
   * @param resolve - find the sink for an address, or undefined when that meeting is not recording that source.
   */
  constructor(maxFrameBytes: number, private readonly resolve: (address: AudioUplinkAddress) => AudioSink | undefined) {
    this.server = new WebSocketServer({ noServer: true, maxPayload: maxFrameBytes })
  }

  /**
   * Take over an authenticated upgrade request.
   * @param req - upgrade request; its query names the meeting and source.
   * @param socket - raw connection.
   * @param head - first packet of the upgraded stream.
   */
  handleUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer): void {
    this.server.handleUpgrade(req, socket, head, (websocket) => {
      const address = parseAudioAddress(req.url)
      const sink = address === undefined ? undefined : this.resolve(address)
      if (address === undefined || sink === undefined) {
        websocket.close(AUDIO_CLOSE.notRecording, 'meeting is not recording')
        return
      }
      this.sockets.set(websocket, address)
      websocket.on('message', (data, isBinary) => {
        if (!isBinary) {
          websocket.close(AUDIO_CLOSE.textFrame, 'binary frames required')
          return
        }
        // ws delivers binary frames as one Buffer unless `binaryType` is changed, which this server never does.
        sink.write(data as Buffer)
      })
      // A frame over `maxPayload` surfaces here before ws closes the socket with 1009; the close is the report.
      websocket.on('error', () => {})
      websocket.on('close', () => { this.sockets.delete(websocket) })
    })
  }

  /**
   * Close every socket feeding one meeting.
   * @param meetingId - meeting that stopped.
   */
  closeMeeting(meetingId: MeetingId): void {
    for (const [websocket, address] of this.sockets) {
      if (address.meetingId === meetingId) websocket.close(AUDIO_CLOSE.stopped, 'meeting stopped')
    }
  }

  /** Terminate every socket; the server accepts no further upgrades. Repeated calls share one close. */
  close(): Promise<void> {
    if (this.closing !== undefined) return this.closing
    for (const websocket of this.sockets.keys()) websocket.terminate()
    this.sockets.clear()
    // The only close error ws reports is a second close, which the guard above rules out.
    this.closing = new Promise<void>((resolve) => { this.server.close(() => { resolve() }) })
    return this.closing
  }
}
