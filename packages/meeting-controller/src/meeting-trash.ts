/**
 * Deleted meetings. An entry under `<meetingsRoot>/.trash/<sessionId>` marks a meeting deleted and holds its meeting
 * directory and Session log until retention expires. The Session log moves only while no Agent holds it, so a meeting
 * viewed since the Host started keeps its log in place until the next Host start.
 */
import { mkdir, readFile, readdir, rename, rm, rmdir, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { isSafeSegment } from './recorder.ts'

const MARKER = 'deleted.json'

/** Moves deleted meetings out of the listed storage and removes them after retention. */
export class MeetingTrash {
  private readonly root: string

  /**
   * @param meetingsRoot - absolute directory owning every meeting directory.
   * @param sessionsRoot - absolute root of the JSONL Session store.
   * @param retentionMs - how long a deleted meeting stays recoverable on disk.
   */
  constructor(private readonly meetingsRoot: string, private readonly sessionsRoot: string, private readonly retentionMs: number) {
    this.root = join(meetingsRoot, '.trash')
  }

  /**
   * @param cwd - a Session's working directory.
   * @returns whether the directory is one meeting directory, so moving it cannot touch a code workspace or the store's own folders.
   */
  ownsMeetingDirectory(cwd: string | undefined): cwd is string {
    if (cwd === undefined || dirname(cwd) !== this.meetingsRoot) return false
    const name = basename(cwd)
    return isSafeSegment(name) && !name.startsWith('.') && name !== 'other'
  }

  /** @returns the Session ids of every deleted meeting; an absent trash holds none. */
  async list(): Promise<string[]> {
    try {
      return (await readdir(this.root, { withFileTypes: true })).filter(entry => entry.isDirectory()).map(entry => entry.name)
    } catch (error) {
      if ((error as { code?: string }).code === 'ENOENT') return []
      throw error
    }
  }

  /**
   * Mark a meeting deleted and move its directory, which holds its recordings, into the trash.
   * @param sessionId - the meeting Session.
   * @param cwd - its meeting directory, accepted by {@link ownsMeetingDirectory}.
   * @param now - deletion time in epoch milliseconds.
   * @throws when the id cannot be a path segment or the directory cannot move; the meeting then stays listed.
   */
  async discard(sessionId: string, cwd: string, now: number): Promise<void> {
    if (!isSafeSegment(sessionId)) throw new Error(`Session id "${sessionId}" cannot name a trash entry`)
    if (!this.ownsMeetingDirectory(cwd)) throw new Error(`"${cwd}" is not a meeting directory`)
    const entry = join(this.root, sessionId)
    await mkdir(entry, { recursive: true })
    await writeFile(join(entry, MARKER), JSON.stringify({ deletedAt: now, cwd }))
    try {
      await rename(cwd, join(entry, 'meeting'))
    } catch (error) {
      // The directory is created lazily for old Sessions and may have been removed by hand.
      if ((error as { code?: string }).code !== 'ENOENT') {
        await rm(entry, { recursive: true, force: true })
        throw error
      }
    }
    await rm(join(this.meetingsRoot, '.sessions', `${sessionId}.path`), { force: true })
  }

  /**
   * Move a deleted meeting's Session log into its trash entry. The caller guarantees no Agent holds the log.
   * @param sessionId - the meeting Session.
   * @returns whether a log moved; `false` when it has already moved or the store holds none.
   */
  async moveSessionLog(sessionId: string): Promise<boolean> {
    if (!isSafeSegment(sessionId)) return false
    let projects: string[]
    try {
      projects = await readdir(this.sessionsRoot)
    } catch (error) {
      if ((error as { code?: string }).code === 'ENOENT') return false
      throw error
    }
    for (const project of projects) {
      const source = join(this.sessionsRoot, project, sessionId)
      if (!await isDirectory(source)) continue
      await mkdir(join(this.root, sessionId), { recursive: true })
      await rename(source, join(this.root, sessionId, 'session'))
      // A project directory still holding another Session refuses removal, which is the intended result.
      await rmdir(join(this.sessionsRoot, project)).catch(() => undefined)
      return true
    }
    return false
  }

  /**
   * Finish deferred log moves and remove entries past retention.
   * @param isHeld - whether an Agent currently holds a Session's log.
   * @param now - current time in epoch milliseconds.
   * @param warn - receives each entry that could not be processed; the other entries still run.
   */
  async sweep(isHeld: (sessionId: string) => boolean, now: number, warn: (message: string) => void): Promise<void> {
    for (const sessionId of await this.list()) {
      try {
        if (!isHeld(sessionId)) await this.moveSessionLog(sessionId)
        const { deletedAt } = JSON.parse(await readFile(join(this.root, sessionId, MARKER), 'utf8')) as { deletedAt: number }
        if (now - deletedAt >= this.retentionMs && !isHeld(sessionId)) await rm(join(this.root, sessionId), { recursive: true, force: true })
      } catch (error) {
        warn(`deleted meeting ${sessionId}: ${error instanceof Error ? error.message : String(error)}`)
      }
    }
  }
}

async function isDirectory(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory()
  } catch (error) {
    if ((error as { code?: string }).code === 'ENOENT') return false
    throw error
  }
}
