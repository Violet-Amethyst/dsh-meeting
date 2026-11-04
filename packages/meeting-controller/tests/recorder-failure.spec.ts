/** Meeting-directory creation surfaces a failure other than a taken name instead of retrying forever. */
import { describe, expect, it, vi } from 'vitest'

// Isolated from recorder.spec.ts because this file mocks `mkdir`; the other file needs real directories.
vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>()
  return {
    ...actual,
    mkdir: vi.fn((_path: string, options?: { recursive?: boolean }) => options?.recursive === true
      ? Promise.resolve(undefined)
      : Promise.reject(Object.assign(new Error('permission denied'), { code: 'EACCES' }))),
  }
})

describe('RecordingStore.createMeetingDirectory', () => {
  it('rethrows a mkdir failure that is not a name collision', async () => {
    const { RecordingStore } = await import('../src/recorder.ts')
    await expect(new RecordingStore('/meetings').createMeetingDirectory(new Date())).rejects.toThrow('permission denied')
  })
})
