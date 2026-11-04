/** Session-scoped viewing preference only; no transcript or generated output is stored here. */
import { defineStore, type EngineStoreHandle } from '@deepseek-ai/dsh-client-store'
import type { AssistMode } from './assist-contract.ts'

const actions = { setMode(state: { mode: AssistMode }, mode: AssistMode) { state.mode = mode } }

/**
 * Create an isolated presentation preference store without inference effects.
 * @returns a viewing store; the live assistant reads its mode from the Host instead.
 */
export function createAssistStore(): EngineStoreHandle<{ mode: AssistMode }, typeof actions> {
  return defineStore({
    init: () => ({ mode: 'observe' as AssistMode }),
    actions,
  })
}
