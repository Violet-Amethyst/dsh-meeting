/** Session-local movable Note viewing state, independent from the authoritative background. */
import { defineStore, type EngineStoreHandle } from '@deepseek-ai/dsh-client-store'
interface NoteViewing { open: boolean; position: { x: number; y: number } }

const actions = {
  toggle(state: NoteViewing) { state.open = !state.open },
  move(state: NoteViewing, position: { x: number; y: number }) { state.position = position },
}

/**
 * Preserve floating-panel interaction state across conversation tabs.
 * @returns the viewing store, independent of durable background content.
 */
export function createNoteStore(): EngineStoreHandle<NoteViewing, typeof actions> {
  return defineStore({
    init: () => ({ open: false, position: { x: 0, y: 160 } }),
    actions,
  })
}
