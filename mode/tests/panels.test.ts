import test from 'node:test'
import assert from 'node:assert/strict'
import { clampPanelWidth, CONTROLS_LIMITS, NAV_LIMITS, parsePanelLayout } from '../src/panels.ts'

test('a dragged width stays within its limits and leaves the transcript usable', () => {
  assert.equal(clampPanelWidth(300, NAV_LIMITS, 224, 800), 300)
  assert.equal(clampPanelWidth(90, NAV_LIMITS, 224, 800), 180)
  assert.equal(clampPanelWidth(900, CONTROLS_LIMITS, 308, 900), 600)
  assert.equal(clampPanelWidth(500, CONTROLS_LIMITS, 308, 400), 348)
  assert.equal(clampPanelWidth(500, CONTROLS_LIMITS, 308, 100), 260, 'the panel minimum wins in a very narrow window')
  assert.equal(clampPanelWidth(300.6, NAV_LIMITS, 224, 800), 301)
})

test('a remembered layout is used only when valid', () => {
  assert.deepEqual(parsePanelLayout('{"width":300,"collapsed":true}', NAV_LIMITS), { width: 300, collapsed: true })
  assert.deepEqual(parsePanelLayout(null, NAV_LIMITS), { collapsed: false })
  assert.deepEqual(parsePanelLayout('not json', NAV_LIMITS), { collapsed: false })
  assert.deepEqual(parsePanelLayout('null', NAV_LIMITS), { collapsed: false })
  assert.deepEqual(parsePanelLayout('{"width":9999}', NAV_LIMITS), { collapsed: false })
  assert.deepEqual(parsePanelLayout('{"width":"300","collapsed":"yes"}', NAV_LIMITS), { collapsed: false })
})
