/** A meeting-only recorded Session remains discoverable and readable without an LLM turn or ASR account. */
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium, type Browser } from 'playwright'
import { afterAll, expect, it, vi } from 'vitest'
import { SESSION_FORMAT_VERSION, SessionId } from '@deepseek-ai/dsh-session'
import {
  launchWebScaffold, parseSeedFixture, readPersistedEvents, realizeSeedFixture, renderSeedFixture,
  type WebScaffold,
} from './scaffold.ts'
import { newEnglishPage } from './support.ts'

const FIXTURE = fileURLToPath(new URL('../../../snapshots/web/meeting-mode/session.v3.jsonl', import.meta.url))
const ID = SessionId('meeting-mode-recorded')
let scaffold: WebScaffold
let browser: Browser

afterAll(async () => {
  await browser?.close()
  await scaffold?.close()
})

it('replays and preserves the complete meeting-only journal across browser reloads', async () => {
  scaffold = await launchWebScaffold()
  await scaffold.ctx.settings.update('llm-pi-ai', { providers: { 'meeting-test': {
    api: 'openai-completions', baseURL: 'https://meeting.invalid/v1', displayName: 'Meeting test',
    models: [
      { id: 'chat', name: 'Chat model' }, { id: 'chat-next', name: 'Next chat model' },
      { id: 'fast', name: 'Fast assist', reasoningEfforts: { off: 'none', low: 'low' } },
      { id: 'careful', name: 'Careful assist', reasoningEfforts: { low: 'low', high: 'high' } },
    ],
  } } })
  await scaffold.ctx.settings.update('agent-default-model', { provider: 'meeting-test', model: 'chat' })
  await expect.poll(() => scaffold.ctx.settings.describe().some(section => section.ns === 'meeting-assistant')).toBe(true)
  await scaffold.ctx.settings.update('meeting-assistant', { defaultModel: { provider: 'meeting-test', model: 'fast', reasoningEffort: 'off' } })
  const fixture = await readFile(FIXTURE, 'utf8')
  const decoded = parseSeedFixture(realizeSeedFixture(scaffold, fixture, ID))
  const handle = await scaffold.ctx.sessionPersistence.create({
    version: SESSION_FORMAT_VERSION, id: ID, cwd: scaffold.workspaceCwd,
    createdAt: 1786406400000, isSeeded: false, delegationDepth: 0,
  })
  await handle.append(decoded.events)
  await handle.close()
  browser = await chromium.launch()
  const page = await newEnglishPage(browser)
  const errors: string[] = []
  page.on('pageerror', (error) => { errors.push(error.message) })
  await page.goto(scaffold.authenticatedUrl, { waitUntil: 'load' })
  const meetingArea = page.getByRole('region', { name: 'Meetings', exact: true })
  // Imported journals without a projection cache are classified on first open.
  const workspaceTree = page.getByRole('tree', { name: 'Sessions', exact: true })
  await workspaceTree.getByRole('treeitem').first().click()
  const workspaceBox = await workspaceTree.getByRole('treeitem').first().boundingBox()
  await workspaceTree.getByRole('treeitem').nth(1).click()
  await meetingArea.getByRole('treeitem').nth(1).click()
  await page.getByRole('tab', { name: 'Chat', exact: true }).waitFor()
  await page.getByRole('tab', { name: 'Trajectory', exact: true }).waitFor()
  const orb = page.getByRole('button', { name: 'Background Note', exact: true })
  const initialOrb = await orb.boundingBox()
  expect(initialOrb?.x).toBeGreaterThan(1000)
  if (!initialOrb) throw new Error('Note button is not visible')
  await page.mouse.move(initialOrb.x + 24, initialOrb.y + 24)
  await page.mouse.down()
  await page.mouse.move(initialOrb.x + 24, 850, { steps: 8 })
  await page.mouse.up()
  expect((await orb.boundingBox())?.y).toBeGreaterThan(700)
  expect(await page.getByRole('dialog', { name: 'Background Note', exact: true }).count()).toBe(0)
  await orb.click()
  const note = page.getByRole('textbox', { name: 'Background Note', exact: true })
  const notePanel = page.getByRole('dialog', { name: 'Background Note', exact: true })
  const beforeResize = await notePanel.boundingBox()
  const rightGrip = await notePanel.getByRole('button', { name: 'Resize Note from bottom right' }).boundingBox()
  if (!beforeResize || !rightGrip) throw new Error('Note resize grip is unavailable')
  await page.mouse.move(rightGrip.x + 11, rightGrip.y + 11)
  await page.mouse.down()
  await page.mouse.move(rightGrip.x + 75, rightGrip.y + 45, { steps: 8 })
  await page.mouse.up()
  const rightResized = await notePanel.boundingBox()
  expect(rightResized?.width).toBeGreaterThan(beforeResize.width)
  expect(rightResized?.height).toBeGreaterThan(beforeResize.height)
  const leftGrip = await notePanel.getByRole('button', { name: 'Resize Note from bottom left' }).boundingBox()
  if (!leftGrip) throw new Error('Left Note resize grip is unavailable')
  await page.mouse.move(leftGrip.x + 11, leftGrip.y + 11)
  await page.mouse.down()
  await page.mouse.move(leftGrip.x - 50, leftGrip.y + 11, { steps: 8 })
  await page.mouse.up()
  expect((await notePanel.boundingBox())?.width).toBeGreaterThan(rightResized?.width ?? 0)
  expect(await notePanel.getByRole('button', { name: 'Close' }).count()).toBe(0)
  await note.fill('Project Alpha: a desktop meeting assistant. October deadline.')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect.poll(async () => page.getByRole('dialog', { name: 'Background Note' }).locator('[role=status]').textContent()).toContain('Saved and locked · Version 1')
  await page.getByRole('tab', { name: 'Assist', exact: true }).click()
  await page.locator('[data-assist-view]').getByText('Please confirm the next step.', { exact: true }).waitFor()
  expect(await page.getByRole('tab').allTextContents()).toEqual(['Chat', 'Assist', 'Meeting', 'Trajectory'])
  const assistantModel = page.getByRole('button', { name: 'Model', exact: true })
  await expect.poll(async () => ({ enabled: await assistantModel.isEnabled(), errors: await page.getByRole('alert').allTextContents() }), { timeout: 10000 }).toEqual({ enabled: true, errors: [] })
  expect(await assistantModel.textContent()).toContain('Fast assist')
  const assistantEffort = page.getByRole('button', { name: 'Reasoning', exact: true })
  await expect.poll(async () => assistantEffort.textContent()).toContain('Off')
  const chatModel = page.getByRole('button', { name: /^Select model/ })
  await assistantModel.click()
  const modelButtonBox = await assistantModel.boundingBox()
  const assistMenuBox = await page.getByRole('menu').last().boundingBox()
  if (!modelButtonBox || !assistMenuBox) throw new Error('Assist model menu was not placed')
  expect(assistMenuBox.y).toBeGreaterThanOrEqual(modelButtonBox.y + modelButtonBox.height)
  expect(await assistantModel.evaluate(element => getComputedStyle(element).fontSize)).toBe('11px')
  await page.getByRole('menuitem', { name: 'Careful assist' }).click()
  await expect.poll(async () => assistantModel.textContent()).toContain('Careful assist')
  await assistantEffort.click()
  await page.getByRole('menuitem', { name: 'High' }).click()
  await expect.poll(async () => assistantEffort.textContent()).toContain('High')
  expect(await chatModel.getAttribute('title')).toBe('Chat model')
  await chatModel.click()
  await page.getByRole('menuitem', { name: /^Model/ }).click()
  await page.getByRole('menuitemradio', { name: 'Next chat model', exact: true }).click()
  await expect.poll(async () => chatModel.getAttribute('title')).toBe('Next chat model')
  expect(await assistantModel.textContent()).toContain('Careful assist')
  expect(await assistantEffort.textContent()).toContain('High')
  expect({ chat: await chatModel.getAttribute('title'), assist: await assistantModel.textContent(), effort: await assistantEffort.textContent() }).toMatchInlineSnapshot(`
    {
      "assist": "ModelCareful assist",
      "chat": "Next chat model",
      "effort": "ReasoningHigh",
    }
  `)
  await page.getByRole('button', { name: 'Assist mode', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Instant', exact: true }).click()
  expect(await note.isEditable()).toBe(true)
  await note.fill('Project Alpha: manual edit during Instant.')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect.poll(async () => page.getByRole('dialog', { name: 'Background Note' }).locator('[role=status]').textContent()).toContain('Saved and locked · Version 2')
  const summary = vi.spyOn(scaffold.ctx.llm, 'stream').mockImplementation(async function* () {
    yield { type: 'text-delta', index: 0, text: 'Project Alpha: regenerated background.' }
    yield { type: 'finish', reason: { kind: 'stop' } }
  })
  await page.getByRole('button', { name: 'Regenerate', exact: true }).click()
  await expect.poll(async () => note.inputValue()).toBe('Project Alpha: regenerated background.')
  expect(summary).toHaveBeenCalledTimes(1)
  summary.mockRestore()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect.poll(async () => page.getByRole('dialog', { name: 'Background Note' }).locator('[role=status]').textContent()).toContain('Saved and locked · Version 4')
  await page.screenshot({ path: '/private/tmp/dsh-note-controls.png', animations: 'disabled' })
  await orb.click()
  expect(await page.locator('[data-assist-side="human"]').count()).toBeGreaterThan(0)
  expect(await page.locator('[data-assist-side="ai"]').count()).toBe(0)
  const bubble = await page.locator('[data-assist-side="human"] p').first().evaluate((element) => {
    const style = getComputedStyle(element)
    return { background: style.backgroundColor, radius: style.borderBottomLeftRadius, width: element.getBoundingClientRect().width }
  })
  expect(bubble.background).not.toBe('rgba(0, 0, 0, 0)')
  const meColor = await page.locator('[data-assist-speaker="me"] p').first().evaluate(element => getComputedStyle(element).backgroundColor)
  const otherColor = await page.locator('[data-assist-speaker="other"] p').first().evaluate(element => getComputedStyle(element).backgroundColor)
  expect({ meColor, otherColor }).toMatchInlineSnapshot(`
    {
      "meColor": "rgb(228, 237, 253)",
      "otherColor": "rgb(245, 246, 247)",
    }
  `)
  expect(meColor).not.toBe(otherColor)
  expect(bubble.radius).toBe('16px')
  expect(bubble.width).toBeLessThanOrEqual(680)
  await page.screenshot({ path: '/private/tmp/dsh-assist-phase1.png', animations: 'disabled' })
  expect(await meetingArea.getByRole('combobox').count()).toBe(0)
  await page.getByRole('tab', { name: 'Meeting', exact: true }).click()
  await page.getByRole('tab', { name: 'Assist', exact: true }).click()
  expect(await page.getByRole('button', { name: 'Assist mode', exact: true }).textContent()).toContain('Instant')
  await page.getByRole('tab', { name: 'Meeting', exact: true }).click()
  // The recorded transcript stays the same with the desktop source adapter present.
  await page.evaluate(() => { Reflect.set(window, 'dshDesktopAudio', { version: 1, start: () => { throw new Error('Replay must not capture audio') } }) })
  for (let pass = 0; pass < 2; pass++) {
    await page.getByText('Please confirm the next step.', { exact: true }).waitFor()
    await page.getByText('We will review the proposal tomorrow.', { exact: true }).waitFor()
    if (pass === 0) await page.reload({ waitUntil: 'load' })
  }
  const persisted = await readPersistedEvents(scaffold, ID)
  const meetingBox = await meetingArea.getByRole('treeitem').first().boundingBox()
  expect(meetingBox?.x).toBe(workspaceBox?.x)
  expect(meetingBox?.height).toBe(workspaceBox?.height)
  expect(persisted.filter(event => event.type.startsWith('meeting-assistant/')).map(event => event.type))
    .toEqual(['meeting-assistant/note', 'meeting-assistant/model', 'meeting-assistant/model', 'meeting-assistant/mode',
      'meeting-assistant/note', 'meeting-assistant/request', 'meeting-assistant/note', 'meeting-assistant/note'])
  expect(renderSeedFixture(decoded.headerLine, persisted.filter(event => !event.type.startsWith('meeting-assistant/') && event.type !== 'model/selection')))
    .toBe(renderSeedFixture(decoded.headerLine, decoded.events))
  await page.getByRole('tab', { name: 'Assist', exact: true }).click()
  await expect.poll(async () => assistantModel.textContent()).toContain('Careful assist')
  expect(await assistantEffort.textContent()).toContain('High')
  await assistantModel.evaluate((element) => {
    (element as HTMLButtonElement).click()
  })
  await page.getByRole('menuitem', { name: 'Default · Fast assist' }).click()
  await expect.poll(async () => assistantEffort.textContent()).toContain('Off')
  expect(await chatModel.getAttribute('title')).toBe('Next chat model')
  await orb.click()
  expect(await page.getByRole('textbox', { name: 'Background Note', exact: true }).inputValue()).toContain('Project Alpha')
  await orb.click()
  await page.getByRole('tab', { name: 'Chat', exact: true }).click()
  expect({
    editable: await page.locator('[data-composer-input]').first().getAttribute('contenteditable'),
    workspacePrompt: await page.getByText('Choose a workspace to start', { exact: true }).count(),
  }).toMatchInlineSnapshot(`
    {
      "editable": "true",
      "workspacePrompt": 0,
    }
  `)
  expect(errors).toEqual([])
}, 60_000)
