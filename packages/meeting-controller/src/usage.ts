import { appendFile, mkdir, readFile, stat } from 'node:fs/promises'
import { dirname, isAbsolute, join, relative } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-agent'
import type { GenerateOptions, StreamChunk, TokenUsage } from '@deepseek-ai/dsh-llm/types'
import type { Session } from '@deepseek-ai/dsh-session'
import { modelPrice, speechPrice } from './usage-prices.ts'
import { usageKinds, type MeetingUsageReport, type UsageAmounts, type UsageBreakdown, type UsageKind, type UsageTotal } from './usage-types.ts'

const empty = (): UsageTotal => ({ usd: 0, cny: 0, calls: 0, unpriced: 0, pending: 0, inputTokens: 0, outputTokens: 0, audioMs: 0 })
const totalKeys = ['usd', 'cny', 'calls', 'unpriced', 'pending', 'inputTokens', 'outputTokens', 'audioMs'] as const
type Record = { sessionId: string; kind: UsageKind; total: UsageTotal }
type Pending = () => Record
type Breakdown = Map<UsageKind, UsageTotal>

function add(target: UsageTotal, source: UsageTotal): void {
  for (const key of totalKeys) target[key] += source[key]
}

function addKind(breakdown: Breakdown, kind: UsageKind, total: UsageTotal): void {
  let row = breakdown.get(kind)
  if (row === undefined) breakdown.set(kind, row = empty())
  add(row, total)
}

function rows(breakdown?: Breakdown): UsageBreakdown[] {
  return usageKinds.map(kind => ({ kind, ...(breakdown?.get(kind) ?? empty()) }))
}

function measure(price: UsageAmounts | undefined, pending: boolean, audioMs = 0, tokens?: TokenUsage): UsageTotal {
  return {
    usd: price?.usd ?? 0, cny: price?.cny ?? 0, calls: 1,
    unpriced: price === undefined && !pending ? 1 : 0, pending: pending ? 1 : 0, audioMs,
    inputTokens: tokens === undefined ? 0 : tokens.inputTokens + (tokens.cacheReadTokens ?? 0) + (tokens.cacheWriteTokens ?? 0),
    outputTokens: tokens?.outputTokens ?? 0,
  }
}

function requestKind(request: GenerateOptions): UsageKind {
  const source = request.messages[0]?.source
  if (source?.kind === 'plugin') {
    if (source.plugin === 'meeting-assistant') return 'assist'
    if (source.plugin === 'meeting-summary') return 'summary'
    if (source.plugin === 'meeting-correction') return 'correction'
  }
  return 'chat'
}

/** Durable usage across meetings, including deleted meetings, plus in-flight calls. */
export class MeetingUsage {
  private readonly path: string
  private readonly active = new Set<Pending>()
  private readonly unsaved: Record[] = []
  private writing = Promise.resolve()
  private cached?: { revision: string; overall: Breakdown; sessions: Map<string, Breakdown>; incomplete: boolean }

  constructor(root: string, private readonly warn: (error: unknown) => void) {
    this.path = join(root, '.usage-v1.jsonl')
  }

  /** Add one DSH model request; successive usage chunks replace the prior sample. */
  async *model(sessionId: string, request: GenerateOptions, next: () => AsyncIterable<StreamChunk>): AsyncIterable<StreamChunk> {
    const kind = requestKind(request)
    let usage: TokenUsage | undefined
    const snapshot = (pending: boolean): Record => ({
      sessionId, kind,
      total: measure(usage && modelPrice(request.provider, request.model, usage), pending, 0, usage),
    })
    const live = () => snapshot(true)
    this.active.add(live)
    try {
      for await (const chunk of next()) {
        if (chunk.type === 'usage' && Object.values(chunk.usage).every(value => Number.isSafeInteger(value) && value >= 0)) usage = chunk.usage
        yield chunk
      }
    } finally {
      this.active.delete(live)
      this.record(snapshot(false))
    }
  }

  /** Track the chargeable duration of one audio stream or file job. */
  speech(sessionId: string, kind: 'recognition' | 'refine', provider: string, duration: () => number | undefined, diarize: boolean, hasKeyterms: boolean): (accepted?: boolean) => void {
    const snapshot = (pending: boolean, accepted: boolean): Record => {
      const ms = duration()
      return { sessionId, kind, total: measure(accepted && ms !== undefined ? speechPrice(provider, kind, ms, diarize, hasKeyterms) : undefined, pending, ms ?? 0) }
    }
    const live = () => snapshot(true, kind === 'recognition')
    this.active.add(live)
    return (accepted = true) => {
      if (this.active.delete(live)) this.record(snapshot(false, accepted))
    }
  }

  /** Tool integrations do not provide itemized external charges to DSH. */
  tool(sessionId: string): void {
    this.record({ sessionId, kind: 'tool', total: measure(undefined, false) })
  }

  private record(record: Record): void {
    this.writing = this.writing.then(async () => {
      await mkdir(dirname(this.path), { recursive: true, mode: 0o700 })
      // The leading newline keeps the next record readable after an interrupted append.
      await appendFile(this.path, `\n${JSON.stringify(record)}\n`, { mode: 0o600 })
    }).catch(error => {
      this.unsaved.push(record)
      this.warn(error)
    })
  }

  flush(): Promise<void> { return this.writing }

  private async read() {
    const file = await stat(this.path)
    const revision = `${file.ino}:${file.size}:${file.mtimeMs}`
    if (this.cached?.revision === revision) return this.cached
    const overall: Breakdown = new Map()
    const sessions = new Map<string, Breakdown>()
    let incomplete = false
    for (const line of (await readFile(this.path, 'utf8')).split('\n')) {
      if (!line) continue
      try {
        const { sessionId, kind, total } = JSON.parse(line) as Record
        if (typeof sessionId !== 'string' || !usageKinds.includes(kind) || !totalKeys.every(key => Number.isFinite(total?.[key]) && total[key] >= 0)) {
          incomplete = true
          continue
        }
        addKind(overall, kind, total)
        let breakdown = sessions.get(sessionId)
        if (breakdown === undefined) sessions.set(sessionId, breakdown = new Map())
        addKind(breakdown, kind, total)
      } catch { incomplete = true }
    }
    return this.cached = { revision, overall, sessions, incomplete }
  }

  /** Return only aggregate use, never request text, credentials, or recordings. */
  async report(sessionId: string | null): Promise<MeetingUsageReport> {
    const live = [...this.active].map(snapshot => snapshot())
    const reading = this.writing.then(() => this.read())
    // Finishing calls already in the live snapshot must append after this read.
    this.writing = reading.then(() => undefined, () => undefined)
    let stored: MeetingUsage['cached']
    let incomplete = false
    try { stored = await reading }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') incomplete = true
    }
    const overallBreakdown = rows(stored?.overall)
    const byKind = sessionId === null ? undefined : stored?.sessions.get(sessionId)
    const breakdown = rows(byKind)
    for (const { sessionId: owner, kind, total } of [...this.unsaved, ...live]) {
      const index = usageKinds.indexOf(kind)
      add(overallBreakdown[index], total)
      if (owner === sessionId) add(breakdown[index], total)
    }
    const overall = empty()
    for (const row of overallBreakdown) add(overall, row)
    const current = sessionId === null ? null : empty()
    if (current !== null) for (const row of breakdown) add(current, row)
    return { current, overall, breakdown: breakdown.filter(row => row.calls > 0), overallBreakdown: overallBreakdown.filter(row => row.calls > 0),
      incomplete: incomplete || stored?.incomplete === true || this.unsaved.length > 0 }
  }
}

/** Attribute metered requests and tool calls to the meeting or its delegated agent. */
export function installMeetingUsage(ctx: Context, root: string, usage: MeetingUsage, isLegacyMeeting: (session: Session) => boolean): void {
  function owner(session: Session): string | undefined {
    const { cwd, parentSession, origin } = session.header
    if (parentSession !== undefined && origin === 'subagent') {
      const parent = ctx.get('agents')?.get(parentSession)
      if (parent !== undefined) return owner(parent.session)
    }
    const path = cwd === undefined ? '' : relative(root, cwd)
    return ((path !== '' && path !== '..' && !path.startsWith('../') && !path.startsWith('..\\') && !isAbsolute(path)) || isLegacyMeeting(session))
      ? session.id : undefined
  }

  ctx.on('llm/stream', (request, next) => {
    const agent = request.sessionId === undefined ? undefined : ctx.get('agents')?.get(request.sessionId)
    const id = agent === undefined ? undefined : owner(agent.session)
    return id === undefined ? next() : usage.model(id, request, next)
  })
  ctx.on('session/event', (session, event) => {
    if (event.type !== 'tool/call') return
    const id = owner(session)
    if (id !== undefined) usage.tool(id)
  })
}
