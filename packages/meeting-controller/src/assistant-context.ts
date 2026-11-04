/** Reuse Chat's prepared material locally, without another project scan per question. */
import type { AssistantEvidence, AssistantProjectionState } from './assistant-data.ts'

export function textBlocks(content: readonly { type: string; text?: string }[] = []): string {
  return content.filter(block => block.type === 'text').map(block => block.text ?? '').join('\n').trim()
}

/** Configuration and credentials are not project briefing material. */
export function safeContext(text: string): string {
  return text.replace(/-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?-----END [^-]*PRIVATE KEY-----/g, '[credential omitted]')
    .split('\n').filter(line => !/(?:api[_-]?key|secret[_-]?key|access[_-]?token|password|authorization)\s*[=:]/i.test(line)).join('\n')
}

export function toolEvidence(name: string, args: Record<string, unknown>, result: string, seq: number): AssistantEvidence | undefined {
  const path = String(args.file_path ?? args.path ?? '')
  if (/(?:^|\/)\.env(?:\.|$)|credentials|voiceprint\.json/i.test(path)) return
  if (name === 'write' && typeof args.content === 'string') {
    return { seq, source: `Chat document: ${path}`, text: safeContext(args.content) }
  }
  if (name === 'read' || name === 'bash' || name === 'web_search') {
    if (name === 'bash' && /\.env|credentials|printenv|voiceprint\.json/i.test(String(args.command ?? ''))) return
    const text = safeContext(result)
    if (!text.trim()) return
    return { seq, source: path || String(args.description ?? name), text }
  }
}

/** Select relevant excerpts while retaining the latest Chat overview across long meetings. */
export function preparedContext(state: AssistantProjectionState, question: string, maxChars: number): {
  conversation: string; projectSources: AssistantEvidence[]
} {
  if (maxChars < 100) return { conversation: '', projectSources: [] }
  const conversation = (state.chatText ?? '').slice(-Math.min(18000, Math.floor(maxChars * .4)))
  let remaining = Math.max(0, maxChars - JSON.stringify(conversation).length - 100)
  const terms = [...new Set((question.toLowerCase().match(/[a-z][a-z0-9_-]{2,}/g) ?? [])
    .filter(term => !['what','how','the','you','your','our','with','does','that','this','from','and','for','can','are'].includes(term)))]
  const chunks = (state.evidence ?? []).flatMap(item => {
    const parts: AssistantEvidence[] = []
    for (let offset = 0; offset < item.text.length; offset += 1800) {
      parts.push({ ...item, text: item.text.slice(Math.max(0, offset - 200), offset + 1800) })
    }
    return parts
  }).map((item, order) => ({ item, order, score: terms.reduce((score, term) => {
    const text = `${item.source}\n${item.text}`.toLowerCase()
    return score + (text.includes(term) ? 1 : 0)
  }, 0) })).sort((a, b) => b.score - a.score || b.item.seq - a.item.seq || a.order - b.order)
  const selected: typeof chunks = []
  for (const chunk of chunks) {
    const size = JSON.stringify(chunk.item).length + 1
    if (size > remaining) continue
    selected.push(chunk); remaining -= size
  }
  selected.sort((a, b) => a.item.seq - b.item.seq || a.order - b.order)
  return { conversation, projectSources: selected.map(chunk => chunk.item) }
}
