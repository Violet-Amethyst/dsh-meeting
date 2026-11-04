/**
 * One-time download and cache of the CAM++ `.onnx` weights. This is the
 * first package in the repository to fetch and reuse a non-npm binary
 * artifact at runtime; everything else ships through the pnpm lockfile.
 * @module @deepseek-ai/dsh-voiceprint-camplusplus/src/model-cache
 */

import { mkdir, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { dshCachePath } from '@deepseek-ai/dsh-home-paths'

/** Default on-disk location for the downloaded model, under the harness home's cache directory. */
export function defaultModelCachePath(): string {
  return dshCachePath({}, 'voiceprint', 'campplus.onnx')
}

/**
 * Resolve a local `.onnx` path for the provider to load, downloading and
 * caching it on first use when no explicit path is configured.
 * @param modelPath - configured local override; empty means "use the cache".
 * @param modelUrl - source URL for the one-time download.
 * @returns the local file path to hand to `sherpa-onnx-node`.
 * @throws when the download fails; the caller sees the vendor's response status and the source URL.
 */
export async function resolveModelPath(modelPath: string, modelUrl: string): Promise<string> {
  if (modelPath.length > 0) return modelPath
  const cachePath = defaultModelCachePath()
  if (await isNonEmptyFile(cachePath)) return cachePath
  await downloadModel(modelUrl, cachePath)
  return cachePath
}

async function isNonEmptyFile(path: string): Promise<boolean> {
  try {
    const info = await stat(path)
    return info.isFile() && info.size > 0
  } catch {
    return false
  }
}

/**
 * Download `url` to `destination`, writing the fully received body through a
 * process-unique partial file first so a crash mid-download never leaves a
 * corrupt file at the final path for a later run to mistake for a complete
 * cache hit. The model is tens of megabytes, so buffering the whole body
 * before one write is simpler than a streaming pipeline for a download this
 * size and this infrequent (once per machine, ever).
 */
async function downloadModel(url: string, destination: string): Promise<void> {
  await mkdir(dirname(destination), { recursive: true })
  const partialPath = `${destination}.partial-${process.pid}`
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`Voiceprint model download failed: ${response.status} ${response.statusText} from ${url}`)
  }
  const bytes = new Uint8Array(await response.arrayBuffer())
  try {
    await writeFile(partialPath, bytes)
    await rename(partialPath, destination)
  } catch (error) {
    await unlink(partialPath).catch(() => {})
    throw error
  }
}
