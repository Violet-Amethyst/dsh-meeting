import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Isolated from model-cache.spec.ts because this file mocks `writeFile` to
// fail, exercising the download's cleanup-and-rethrow path after a
// successful fetch; the other file's tests need real writes to succeed.
vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>()
  return { ...actual, writeFile: vi.fn(() => Promise.reject(new Error('disk full'))) }
})

describe('resolveModelPath write failure', () => {
  let dshHome: string
  let originalDshHome: string | undefined
  let originalFetch: typeof fetch

  beforeEach(async () => {
    dshHome = await mkdtemp(join(tmpdir(), 'dsh-voiceprint-write-fail-'))
    originalDshHome = process.env.DSH_HOME
    process.env.DSH_HOME = dshHome
    originalFetch = globalThis.fetch
    globalThis.fetch = vi.fn(() => Promise.resolve(new Response(new Uint8Array([1, 2, 3]), { status: 200 })))
  })

  afterEach(async () => {
    globalThis.fetch = originalFetch
    if (originalDshHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = originalDshHome
    await rm(dshHome, { recursive: true, force: true })
  })

  it('cleans up the partial file and rethrows when the write fails after a successful fetch', async () => {
    const { resolveModelPath } = await import('@deepseek-ai/dsh-voiceprint-camplusplus')
    await expect(resolveModelPath('', 'https://example.invalid/model.onnx')).rejects.toThrow('disk full')
  })
})
