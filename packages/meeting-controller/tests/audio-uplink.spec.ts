/** The audio uplink: authenticated upgrades, binary-only frames, and no audio outside a recording meeting. */
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import WebSocket from 'ws'
import { AudioUplink, MEETING_AUDIO_PATH, parseAudioAddress } from '../src/audio-uplink.ts'
import type { MeetingId } from '@deepseek-ai/dsh-api-meeting-controller'

const servers: Server[] = []
const uplinks: AudioUplink[] = []
afterEach(async () => {
  await Promise.all(uplinks.splice(0).map(uplink => uplink.close()))
  await Promise.all(servers.splice(0).map(server => new Promise<void>((resolve) => { server.close(() => { resolve() }) })))
})

async function listen(uplink: AudioUplink): Promise<string> {
  const server = createServer((_req, res) => { res.writeHead(404); res.end() })
  servers.push(server)
  server.on('upgrade', (req, socket, head) => { uplink.handleUpgrade(req, socket, head) })
  await new Promise<void>((resolve) => { server.listen(0, '127.0.0.1', () => { resolve() }) })
  return `ws://127.0.0.1:${String((server.address() as AddressInfo).port)}${MEETING_AUDIO_PATH}`
}

function closed(socket: WebSocket): Promise<{ code: number; reason: string }> {
  return new Promise((resolve) => { socket.on('close', (code, reason) => { resolve({ code, reason: reason.toString() }) }) })
}

const opened = (socket: WebSocket): Promise<void> => new Promise((resolve, reject) => { socket.once('open', resolve); socket.once('error', reject) })
const settle = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 10))

describe('parseAudioAddress', () => {
  it('requires session, meeting, and a known source', () => {
    expect(parseAudioAddress('/api/meeting.audio?sessionId=s&meetingId=m&source=mic')).toEqual({ sessionId: 's', meetingId: 'm', source: 'mic' })
    expect(parseAudioAddress('/api/meeting.audio?sessionId=s&meetingId=m&source=others')).toEqual({ sessionId: 's', meetingId: 'm', source: 'others' })
    expect(parseAudioAddress('/api/meeting.audio?sessionId=s&meetingId=m&source=tv')).toBeUndefined()
    expect(parseAudioAddress('/api/meeting.audio?sessionId=&meetingId=m&source=mic')).toBeUndefined()
    expect(parseAudioAddress('/api/meeting.audio?sessionId=s&source=mic')).toBeUndefined()
    expect(parseAudioAddress(undefined)).toBeUndefined()
  })
})

describe('AudioUplink', () => {
  it('forwards binary frames of a recording meeting and closes sockets when the meeting stops', async () => {
    const written: number[] = []
    const uplink = new AudioUplink(4096, address => (address.meetingId === 'm1' && address.source === 'mic' ? { write: (pcm) => { written.push(pcm.byteLength) } } : undefined))
    uplinks.push(uplink)
    const url = await listen(uplink)
    const socket = new WebSocket(`${url}?sessionId=s&meetingId=m1&source=mic`)
    await opened(socket)
    socket.send(Buffer.alloc(320))
    socket.send(Buffer.alloc(160))
    await settle()
    expect(written).toEqual([320, 160])
    uplink.closeMeeting('other' as MeetingId)
    await settle()
    expect(socket.readyState).toBe(WebSocket.OPEN)
    const ending = closed(socket)
    uplink.closeMeeting('m1' as MeetingId)
    expect(await ending).toEqual({ code: 1000, reason: 'meeting stopped' })
  })

  it('refuses a meeting that is not recording, a malformed address, and text frames', async () => {
    const resolve = vi.fn(() => undefined)
    const uplink = new AudioUplink(4096, resolve)
    uplinks.push(uplink)
    const url = await listen(uplink)
    const refused = new WebSocket(`${url}?sessionId=s&meetingId=m1&source=others`)
    expect(await closed(refused)).toEqual({ code: 1008, reason: 'meeting is not recording' })
    expect(resolve).toHaveBeenCalledWith({ sessionId: 's', meetingId: 'm1', source: 'others' })
    const malformed = new WebSocket(`${url}?sessionId=s`)
    expect(await closed(malformed)).toEqual({ code: 1008, reason: 'meeting is not recording' })
    expect(resolve).toHaveBeenCalledOnce()

    const written: number[] = []
    resolve.mockImplementation(() => ({ write: (pcm: Uint8Array) => { written.push(pcm.byteLength) } }) as never)
    const texting = new WebSocket(`${url}?sessionId=s&meetingId=m1&source=mic`)
    await opened(texting)
    texting.send('hello')
    expect(await closed(texting)).toEqual({ code: 1003, reason: 'binary frames required' })
    expect(written).toEqual([])
  })

  it('drops the socket when a frame exceeds the configured size and terminates every socket on close', async () => {
    const uplink = new AudioUplink(100, () => ({ write: () => {} }))
    uplinks.push(uplink)
    const url = await listen(uplink)
    const big = new WebSocket(`${url}?sessionId=s&meetingId=m1&source=mic`)
    await opened(big)
    big.send(Buffer.alloc(101))
    expect((await closed(big)).code).toBe(1009)
    const lingering = new WebSocket(`${url}?sessionId=s&meetingId=m1&source=mic`)
    await opened(lingering)
    const gone = closed(lingering)
    await uplink.close()
    expect((await gone).code).toBe(1006)
  })
})
