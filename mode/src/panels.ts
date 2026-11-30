/** Widths and collapsed state of the meeting shell's side panels, remembered per browser. */

/** Bounds a panel's width stays within. */
export interface PanelLimits {
  readonly min: number
  readonly max: number
}

/** One panel's remembered layout; no width means the stylesheet default. */
export interface PanelLayout {
  readonly width?: number
  readonly collapsed: boolean
}

/** The meeting list. */
export const NAV_LIMITS: PanelLimits = { min: 180, max: 420 }
/** The meeting controls. */
export const CONTROLS_LIMITS: PanelLimits = { min: 260, max: 600 }
/** The transcript keeps at least this width while a panel is dragged. */
export const MAIN_MIN_WIDTH = 360

const storageKey = (name: string): string => `dsh-meeting:panel:${name}`

export const SPLIT_MIN = 25
export const SPLIT_MAX = 75
export const SPLIT_DEFAULT = 50
const splitKey = 'dsh-meeting:split-height'

export function clampSplitHeight(percent: number): number {
  return Number.isFinite(percent) ? Math.min(SPLIT_MAX, Math.max(SPLIT_MIN, Math.round(percent))) : SPLIT_DEFAULT
}

export function readSplitHeight(): number {
  try {
    const stored = globalThis.localStorage?.getItem(splitKey)
    return stored ? clampSplitHeight(Number(stored)) : SPLIT_DEFAULT
  } catch { return SPLIT_DEFAULT }
}

export function writeSplitHeight(percent: number): void {
  try { globalThis.localStorage?.setItem(splitKey, String(percent)) }
  catch { /* The layout still applies to this page. */ }
}

/**
 * Keep a dragged width inside its limits without squeezing the transcript below {@link MAIN_MIN_WIDTH}.
 * @param width - requested width in pixels.
 * @param limits - the panel's bounds.
 * @param current - the panel's width now.
 * @param mainWidth - the transcript's width now.
 * @returns the width to apply; the transcript's floor yields to the panel's minimum.
 */
export function clampPanelWidth(width: number, limits: PanelLimits, current: number, mainWidth: number): number {
  const available = current + mainWidth - MAIN_MIN_WIDTH
  return Math.round(Math.max(limits.min, Math.min(width, limits.max, available)))
}

/**
 * Parse a remembered layout, which may be absent, stale, or edited by hand.
 * @param text - stored JSON.
 * @param limits - the panel's bounds.
 * @returns the valid layout; anything else falls back to the stylesheet default.
 */
export function parsePanelLayout(text: string | null, limits: PanelLimits): PanelLayout {
  let value: unknown
  try { value = JSON.parse(text ?? '{}') }
  catch { return { collapsed: false } /* Malformed storage carries no usable choice. */ }
  if (typeof value !== 'object' || value === null) return { collapsed: false }
  const { width, collapsed } = value as { width?: unknown; collapsed?: unknown }
  const usable = typeof width === 'number' && Number.isFinite(width) && width >= limits.min && width <= limits.max
  return { ...usable ? { width } : {}, collapsed: collapsed === true }
}

/**
 * @param name - panel name.
 * @param limits - the panel's bounds.
 * @returns the layout remembered in this browser.
 */
export function readPanelLayout(name: string, limits: PanelLimits): PanelLayout {
  let text: string | null = null
  try { text = globalThis.localStorage?.getItem(storageKey(name)) ?? null }
  catch { /* Storage can be blocked; the stylesheet default applies. */ }
  return parsePanelLayout(text, limits)
}

/**
 * @param name - panel name.
 * @param layout - the layout to remember.
 */
export function writePanelLayout(name: string, layout: PanelLayout): void {
  try { globalThis.localStorage?.setItem(storageKey(name), JSON.stringify(layout)) }
  catch { /* Storage can be blocked; the layout still applies to this page. */ }
}
