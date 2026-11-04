import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { defaultModelCachePath, resolveModelPath } from '@deepseek-ai/dsh-voiceprint-camplusplus'

describe('resolveModelPath', () => {
  let dshHome: string
  let originalDshHome: string | undefined
  let originalFetch: typeof fetch

  beforeEach(async () => {
    dshHome = await mkdtemp(join(tmpdir(), 'dsh-voiceprint-test-'))
    originalDshHome = process.env.DSH_HOME
    process.env.DSH_HOME = dshHome
    originalFetch = globalThis.fetch
  })

  afterEach(async () => {
    globalThis.fetch = originalFetch
    if (originalDshHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = originalDshHome
    await rm(dshHome, { recursive: true, force: true })
  })

  it('returns an explicit modelPath unchanged without touching the network', async () => {
    globalThis.fetch = vi.fn()
    const resolved = await resolveModelPath('/explicit/model.onnx', 'https://example.invalid/model.onnx')
    expect(resolved).toBe('/explicit/model.onnx')
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it('reuses an existing non-empty cache file without downloading', async () => {
    const cachePath = defaultModelCachePath()
    await mkdir(dirname(cachePath), { recursive: true })
    await writeFile(cachePath, 'cached-model-bytes')
    globalThis.fetch = vi.fn()
    const resolved = await resolveModelPath('', 'https://example.invalid/model.onnx')
    expect(resolved).toBe(cachePath)
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it('downloads and caches the model when no local copy exists', async () => {
    const body = new Uint8Array([1, 2, 3, 4])
    globalThis.fetch = vi.fn(() => Promise.resolve(new Response(body, { status: 200 })))
    const resolved = await resolveModelPath('', 'https://example.invalid/model.onnx')
    expect(resolved).toBe(defaultModelCachePath())
    const written = await readFile(resolved)
    expect(new Uint8Array(written)).toEqual(body)
  })

  it('throws and leaves no file behind when the download response is not ok', async () => {
    globalThis.fetch = vi.fn(() => Promise.resolve(new Response('nope', { status: 404, statusText: 'Not Found' })))
    await expect(resolveModelPath('', 'https://example.invalid/model.onnx')).rejects.toThrow('Voiceprint model download failed: 404 Not Found')
    await expect(readFile(defaultModelCachePath())).rejects.toThrow()
  })
})
