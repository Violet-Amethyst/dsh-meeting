/** Real Web profile and browser audio graph; only the audio sources and ASR vendor are synthetic. */
import { readFile } from 'node:fs/promises'
import { chromium, type Browser, type Page } from 'playwright'
import { afterAll, afterEach, beforeAll, expect, it } from 'vitest'
import { AsrSegmentQueue, asrProviderId } from '@deepseek-ai/dsh-asr'
import type { SessionEvent } from '@deepseek-ai/dsh-session/types'
import type {} from '@deepseek-ai/dsh-api-meeting-controller/types'
import { launchWebScaffold, type WebScaffold } from './scaffold.ts'
import { connectFreshWorkspace, newEnglishPage } from './support.ts'

let scaffold: WebScaffold
let browser: Browser
let page: Page
const channels: { queue: AsrSegmentQueue; bytes: number; diarize: boolean; ended: boolean }[] = []
const events: SessionEvent[] = []
const pageErrors: string[] = []
let interruptAudio: (() => Promise<void>) | undefined

beforeAll(async () => {
  scaffold = await launchWebScaffold()
  scaffold.ctx.on('session/event', (_session, event) => { events.push(event) })
  scaffold.ctx.asr.register({
    id: asrProviderId('browser-test'), label: 'Browser test ASR', credentialRef: 'UNUSED_TEST_KEY',
    open: async (request) => {
      const channel = { queue: new AsrSegmentQueue(), bytes: 0, diarize: request.diarize, ended: false }
      channels.push(channel)
      request.signal.addEventListener('abort', () => { channel.ended = true; channel.queue.finish() }, { once: true })
      return {
        segments: channel.queue,
        write: (bytes) => { channel.bytes += bytes.byteLength },
        end: async () => { channel.ended = true; channel.queue.finish() },
      }
    },
  })
  browser = await chromium.launch()
  page = await newEnglishPage(browser)
  page.on('pageerror', (error) => { pageErrors.push(error.message) })
  await page.routeWebSocket(url => url.pathname === '/api/meeting.audio', (route) => {
    route.connectToServer()
    if (new URL(route.url()).searchParams.get('source') === 'mic') interruptAudio = () => route.close({ code: 1011, reason: 'Test connection interrupted' })
  })
  await page.addInitScript(() => {
    const streams: MediaStream[] = []
    const contexts: AudioContext[] = []
    const scope = window as typeof window & { meetingTest?: { streams: MediaStream[]; contexts: AudioContext[] } }
    scope.meetingTest = { streams, contexts }
    const makeStream = () => {
      const context = new AudioContext()
      const oscillator = context.createOscillator()
      const destination = context.createMediaStreamDestination()
      oscillator.connect(destination)
      oscillator.start()
      streams.push(destination.stream)
      contexts.push(context)
      return destination.stream
    }
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: async () => makeStream() })
    Object.defineProperty(navigator.mediaDevices, 'getDisplayMedia', { value: async () => makeStream() })
    Object.defineProperty(navigator.mediaDevices, 'enumerateDevices', { value: async () => [
      { kind: 'audioinput', deviceId: 'test-a', label: 'Test microphone A' },
      { kind: 'audioinput', deviceId: 'test-b', label: 'Test microphone B' },
    ] })
  })
  await page.goto(scaffold.authenticatedUrl, { waitUntil: 'load' })
  await connectFreshWorkspace(page, scaffold.workspaceCwd).catch(async (error: unknown) => {
    throw new Error(`${String(error)}\n${await page.locator('body').innerText()}\n${pageErrors.join('\n')}`)
  })
  await page.locator('[data-sidebar-right-expand]').click()
  await page.getByText('Meeting mode', { exact: true }).click()
  await page.locator('[data-meeting-tab]').waitFor({ timeout: 10000 }).catch(async (error: unknown) => {
    throw new Error(`${String(error)}\n${await page.locator('body').innerText()}\n${pageErrors.join('\n')}`)
  })
  await page.getByRole('combobox', { name: 'Speech provider' }).selectOption('browser-test')
}, 120_000)

afterAll(async () => {
  await browser?.close()
  await scaffold?.close()
})

afterEach(async () => {
  if (page === undefined) return
  const stop = page.locator('[data-meeting-tab]').getByRole('button', { name: 'End meeting', exact: true })
  if (await stop.isVisible()) await stop.click()
  await expect.poll(async () => ({
    ending: await page.locator('[data-meeting-tab]').getByRole('button', { name: 'Ending…', exact: true }).count(),
    stops: events.filter(event => event.type === 'meeting/stop').length,
    starts: events.filter(event => event.type === 'meeting/start').length,
  }), { timeout: 10000 }).toMatchObject({ ending: 0 })
  expect(pageErrors).toEqual([])
})

it('opens a separate meeting directory with an enabled composer and image uploads before recording', async () => {
  await page.getByRole('tab', { name: 'Meeting', exact: true }).waitFor()
  expect(await page.getByRole('tab', { name: 'Chat', exact: true }).count()).toBe(1)
  expect(await page.getByRole('tab', { name: 'Trajectory', exact: true }).count()).toBe(1)
  const directory = page.locator('[data-meeting-directory]')
  await directory.waitFor()
  const cwd = await directory.getAttribute('data-meeting-directory')
  expect(cwd).toContain('/meetings/')
  expect(cwd).not.toBe(scaffold.workspaceCwd)
  const editor = page.locator('[data-composer-input]').first()
  await expect.poll(() => editor.getAttribute('contenteditable')).toBe('true')
  const image = await readFile(new URL('../../../snapshots/session/read-image/workspace/red.png', import.meta.url))
  await page.locator('input[type="file"]').setInputFiles({ name: 'meeting-slide.png', mimeType: 'image/png', buffer: image })
  const rail = page.getByRole('group', { name: 'Pending attachments' })
  await rail.locator('img').waitFor()
  expect(await rail.locator('img').getAttribute('src')).toBeTruthy()
  expect(await page.getByRole('button', { name: 'Choose workspace', exact: true }).count()).toBe(0)
  expect(channels).toHaveLength(0)
  expect(events.filter(event => event.type === 'meeting/start')).toHaveLength(0)
  expect(await page.evaluate(() => {
    return (window as typeof window & { meetingTest: { streams: MediaStream[] } }).meetingTest.streams.length
  })).toBe(0)
  await page.reload({ waitUntil: 'load' })
  await page.getByRole('tab', { name: 'Meeting', exact: true }).waitFor()
  await page.locator('[data-meeting-tab]').waitFor()
  expect(await directory.getAttribute('data-meeting-directory')).toBe(cwd)
  expect(await editor.getAttribute('contenteditable')).toBe('true')
  await page.screenshot({ path: '/private/tmp/dsh-new-meeting-entry.png' })
  await page.getByRole('combobox', { name: 'Speech provider' }).selectOption('browser-test')
})

it('streams two PCM sources, renders partials, persists finals, switches input, and releases capture', async () => {
  const panel = page.locator('[data-meeting-tab]')
  await panel.getByRole('button', { name: 'Start meeting', exact: true }).click()
  await panel.getByRole('button', { name: 'End meeting', exact: true }).waitFor()
  await expect.poll(() => channels.length).toBe(2)
  await expect.poll(() => channels.every(channel => channel.bytes >= 3200), { timeout: 10_000 }).toBe(true)
  expect(channels.map(channel => channel.diarize)).toEqual([false, true])
  channels[0]!.queue.push({ text: 'Microphone partial', startMs: 0, endMs: 500, final: false })
  await panel.getByText('Microphone partial').waitFor()
  channels[0]!.queue.push({ text: 'Microphone final', startMs: 0, endMs: 1000, final: true })
  channels[1]!.queue.push({ text: 'Remote final', speaker: 'A', startMs: 0, endMs: 1000, final: true })
  await expect.poll(() => events.filter(event => event.type === 'meeting/segment').length).toBe(2)
  expect(events.filter(event => event.type === 'meeting/segment').map(event => event.data.speaker)).toEqual(['me', 'S1'])
  await panel.getByRole('combobox', { name: 'Microphone', exact: true }).selectOption('test-b')
  await expect.poll(() => page.evaluate(() => {
    const streams = (window as typeof window & { meetingTest: { streams: MediaStream[] } }).meetingTest.streams
    return streams.length === 3 && streams[0]!.getTracks().every(track => track.readyState === 'ended') && streams[2]!.active
  })).toBe(true)
  const micBytes = channels[0]!.bytes
  await page.evaluate(() => {
    const stream = (window as typeof window & { meetingTest: { streams: MediaStream[] } }).meetingTest.streams[1]!
    for (const track of stream.getTracks()) { track.stop(); track.dispatchEvent(new Event('ended')) }
  })
  await panel.getByRole('alert').waitFor()
  await expect.poll(() => channels[0]!.bytes).toBeGreaterThan(micBytes)
  await panel.getByRole('button', { name: 'End meeting', exact: true }).click()
  await expect.poll(() => channels.every(channel => channel.ended)).toBe(true)
  await expect.poll(() => events.filter(event => event.type === 'meeting/stop').length).toBe(1)
  expect(await page.evaluate(() => (window as typeof window & { meetingTest: { streams: MediaStream[] } }).meetingTest.streams.every(stream => stream.getTracks().every(track => track.readyState === 'ended')))).toBe(true)
  await page.getByRole('tab', { name: 'Meeting', exact: true }).click()
  await page.getByText('Microphone final').waitFor()
  await page.getByText('Remote final').waitFor()
  await page.reload({ waitUntil: 'load' })
  await page.getByText('Microphone final').waitFor()
  await page.getByText('Remote final').waitFor()
}, 60_000)

it('reports a provider failure and releases both browser sources', async () => {
  const panel = page.locator('[data-meeting-tab]')
  await panel.getByRole('combobox', { name: 'Speech provider' }).selectOption('browser-test')
  await panel.getByRole('button', { name: 'Start meeting', exact: true }).click()
  await expect.poll(() => channels.length).toBe(4)
  await expect.poll(() => channels[2]!.bytes).toBeGreaterThan(0)
  channels[3]!.queue.fail(new Error('Synthetic provider disconnected'))
  await panel.getByRole('alert').filter({ hasText: 'Synthetic provider disconnected' }).waitFor()
  await expect.poll(() => channels.every(channel => channel.ended)).toBe(true)
  await expect.poll(() => page.evaluate(() => (window as typeof window & { meetingTest: { streams: MediaStream[] } }).meetingTest.streams.every(stream => stream.getTracks().every(track => track.readyState === 'ended')))).toBe(true)
}, 30_000)

it('reconnects a broken audio uplink without opening another provider stream', async () => {
  const panel = page.locator('[data-meeting-tab]')
  const offset = channels.length
  interruptAudio = undefined
  await panel.getByRole('button', { name: 'Start meeting', exact: true }).click()
  await expect.poll(() => channels.length).toBe(offset + 2)
  await expect.poll(() => channels[offset]!.bytes, { timeout: 10_000 }).toBeGreaterThan(0)
  expect(interruptAudio).toBeDefined()
  await interruptAudio!()
  const before = channels[offset]!.bytes
  await expect.poll(() => channels[offset]!.bytes, { timeout: 10_000 }).toBeGreaterThan(before + 3200)
  expect(channels.length).toBe(offset + 2)
  await panel.getByRole('button', { name: 'End meeting', exact: true }).click()
  await expect.poll(() => channels.every(channel => channel.ended)).toBe(true)
}, 30_000)

it('routes desktop bridge PCM through the existing meeting streams and releases both native handles', async () => {
  page.setDefaultTimeout(5000)
  await page.evaluate(() => {
    const state = { sources: [] as string[], stopped: 0 }
    Object.assign(window, {
      desktopAudioTest: state,
      dshDesktopAudio: {
        version: 1,
        start: async (source: string, frame: (pcm: ArrayBuffer) => void) => {
          state.sources.push(source)
          const timer = setInterval(() => { frame(new Int16Array(1600).fill(4096).buffer) }, 100)
          return { stop: () => { clearInterval(timer); state.stopped++ } }
        },
      },
    })
  })
  const panel = page.locator('[data-meeting-tab]')
  await panel.getByRole('combobox', { name: 'Microphone', exact: true }).selectOption('')
  const offset = channels.length
  await panel.getByRole('button', { name: 'Start meeting', exact: true }).click()
  await expect.poll(() => channels.length).toBe(offset + 2)
  await expect.poll(() => channels.slice(offset).every(channel => channel.bytes >= 3200)).toBe(true)
  channels[offset]!.queue.push({ text: 'Native microphone partial', startMs: 0, endMs: 500, final: false })
  await panel.getByText('Native microphone partial').waitFor({ timeout: 5000 })
  channels[offset]!.queue.push({ text: 'Native microphone transcript', startMs: 0, endMs: 1000, final: true })
  await expect.poll(() => events.some(event => event.type === 'meeting/segment' && event.data.text === 'Native microphone transcript')).toBe(true)
  await panel.getByRole('button', { name: 'End meeting', exact: true }).click()
  await expect.poll(() => page.evaluate(() => (window as typeof window & { desktopAudioTest: { sources: string[]; stopped: number } }).desktopAudioTest)).toEqual({ sources: ['microphone', 'system'], stopped: 2 })
  expect(channels.slice(offset).every(channel => channel.ended)).toBe(true)
}, 30_000)
