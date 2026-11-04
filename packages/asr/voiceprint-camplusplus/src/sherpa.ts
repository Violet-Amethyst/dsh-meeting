/**
 * Caller-relative lazy load of the native `sherpa-onnx-node` addon, so a
 * platform without a matching prebuilt binary only fails when this
 * provider is actually used, not at plugin load.
 * @module @deepseek-ai/dsh-voiceprint-camplusplus/src/sherpa
 */

import type * as SherpaOnnxNode from 'sherpa-onnx-node'
import { createLazyRequire } from '@deepseek-ai/dsh-lazy-require'

/** Resolve the `sherpa-onnx-node` module namespace on first use; cached after a successful load. */
export const requireSherpaOnnx = createLazyRequire<typeof SherpaOnnxNode>('sherpa-onnx-node', import.meta.url)
