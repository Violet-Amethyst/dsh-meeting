/** Config fields every WebSocket provider validates the same way. */
import z from '@deepseek-ai/schemastery'

/** Handshake and shutdown bounds of one provider stream, in milliseconds. */
export interface AsrTimeoutConfig {
  /** Milliseconds allowed from connect until the vendor accepts audio. */
  readonly connectTimeoutMs: number
  /** Milliseconds allowed after the farewell for the vendor's final segments. */
  readonly endTimeoutMs: number
}

/**
 * Schema fields for {@link AsrTimeoutConfig}; each provider spreads them into its `Config` with the defaults its vendor handshake needs.
 * @param defaults - deployment defaults for both bounds.
 * @returns positive-integer schema fields keyed like {@link AsrTimeoutConfig}.
 */
export function asrTimeoutFields(defaults: AsrTimeoutConfig): { connectTimeoutMs: z<number>; endTimeoutMs: z<number> } {
  return {
    connectTimeoutMs: z.number().step(1).min(1).default(defaults.connectTimeoutMs),
    endTimeoutMs: z.number().step(1).min(1).default(defaults.endTimeoutMs),
  }
}
