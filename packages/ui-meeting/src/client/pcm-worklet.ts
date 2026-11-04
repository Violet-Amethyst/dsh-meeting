/**
 * AudioWorklet body shipped as source text: it is stringified into a Blob URL
 * at capture time, so it must stay self-contained (no imports, no closures).
 */

/** Processor name registered inside the worklet and instantiated by the page. */
export const PCM_WORKLET_NAME = 'dsh-pcm-worklet'

/** Samples per posted frame: 100 ms at 16 kHz. */
export const PCM_FRAME_SAMPLES = 1600

declare class AudioWorkletProcessor {
  readonly port: MessagePort
  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean
}
declare function registerProcessor(name: string, processor: typeof AudioWorkletProcessor): void

/** Worklet body: fold the first input channel into 100 ms PCM16 frames and post each as a transferred buffer. */
export function pcmWorklet(): void {
  const FRAME = 1600
  class PcmProcessor extends AudioWorkletProcessor {
    private buffer = new Int16Array(FRAME)
    private offset = 0
    override process(inputs: Float32Array[][]): boolean {
      const channel = inputs[0]?.[0]
      if (channel === undefined) return true
      for (const sample of channel) {
        const clamped = Math.max(-1, Math.min(1, sample))
        this.buffer[this.offset] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff
        this.offset += 1
        if (this.offset === FRAME) {
          const frame = this.buffer.buffer.slice(0)
          this.port.postMessage(frame, [frame])
          this.offset = 0
        }
      }
      return true
    }
  }
  registerProcessor('dsh-pcm-worklet', PcmProcessor)
}

/**
 * Build the module source the page loads with `audioWorklet.addModule`.
 * @returns JavaScript text that registers the processor.
 */
export function pcmWorkletSource(): string {
  return `(${pcmWorklet.toString()})()`
}
