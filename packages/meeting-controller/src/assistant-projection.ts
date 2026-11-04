import { meetingEventIdentity } from '../../../support/event-identity.ts'
/** Bounded context derived from logged chat and speech; advice never becomes meeting facts. */
import { z } from 'zod'
import type { ProjectionDefinition } from '@deepseek-ai/dsh-session-projection'
import type { AssistantProjectionState } from './assistant-data.ts'
import { safeContext, textBlocks, toolEvidence } from './assistant-context.ts'
import { defaultReplyPreferences, replyPreferencesFromChat } from './assistant-preferences.ts'

/**
 * Rebuild private state from durable events without duplicating transcript facts.
 * @param maxChars - retained recent source budget.
 * @param maxAnswers - retained private outputs.
 * @returns the Host-only fold.
 */
export function assistantProjection(maxChars: number, maxAnswers: number): ProjectionDefinition<'meetingAssistant', AssistantProjectionState> {
  const note = z.object({ text: z.string(), version: z.number(), coveredSeq: z.number(), pinned: z.boolean().optional() })
  const answer = z.object({ id: z.string(), createdAt: z.number(), question: z.string(), text: z.string(), noteVersion: z.number(), status: z.enum(['pending', 'complete', 'stale', 'failed']) })
  return {
    key: 'meetingAssistant', stateVersion: 5,
    stateSchema: z.object({ model: z.object({ provider: z.string(), model: z.string(), reasoningEffort: z.string().optional() }).nullable().optional(), note, mode: z.enum(['observe', 'instant']), answers: z.array(answer.extend({ meetingId: z.string(), sourceTurnIds: z.array(z.string()) })), error: z.string().nullable(), sourceText: z.string(), sourceSeq: z.number(), replyPreferences: z.object({ maxSentences: z.number(), maxWords: z.number(), simpleLanguage: z.boolean(), tone: z.enum(['business', 'technical']), language: z.enum(['caller', 'English', 'Chinese']) }).optional(), chatText: z.string().optional(), evidence: z.array(z.object({ seq: z.number(), source: z.string(), text: z.string() })).optional(), pendingTools: z.record(z.string(), z.object({ name: z.string(), args: z.record(z.string(), z.unknown()) })).optional() }) as unknown as z.ZodType<AssistantProjectionState>,
    init: () => ({ note: { text: '', version: 0, coveredSeq: -1, pinned: false }, mode: 'observe', answers: [], error: null, sourceText: '', sourceSeq: -1, chatText: '', evidence: [], pendingTools: {}, replyPreferences: defaultReplyPreferences }),
    apply: (state, incoming) => {
    const event = meetingEventIdentity(incoming)
      if (event.type === 'meeting-assistant/model') return { ...state, model: event.data.selection }
      if (event.type === 'meeting-assistant/note') return { ...state, note: event.data }
      if (event.type === 'meeting-assistant/mode') return { ...state, mode: event.data.mode }
      if (event.type === 'meeting-assistant/answer') return { ...state, answers: [...state.answers.filter(answer => answer.id !== event.data.id), event.data].slice(-maxAnswers) }
      if (event.type === 'tool/call') {
        let args: Record<string, unknown>
        try { args = JSON.parse(event.data.arguments) } catch { return state }
        if (!args || typeof args !== 'object') return state
        if (JSON.stringify(args).length > maxChars * 2) return state
        return { ...state, pendingTools: Object.fromEntries([...Object.entries(state.pendingTools ?? {}), [event.data.callId, { name: event.data.name, args }]].slice(-128)) }
      }
      if (event.type === 'tool/result') {
        const callId = event.data.message.source.callId
        const call = state.pendingTools?.[callId]
        const pendingTools = { ...state.pendingTools }; delete pendingTools[callId]
        const item = call && !event.data.error ? toolEvidence(call.name, call.args, textBlocks(event.data.message.content), event.seq) : undefined
        if (!item) return { ...state, pendingTools }
        const evidence = [...(state.evidence ?? []).filter(old => old.source !== item.source), { ...item, text: item.text.slice(0, maxChars * 2) }]
        let size = evidence.reduce((sum, old) => sum + old.text.length, 0)
        while (size > maxChars * 6 && evidence.length > 1) size -= evidence.shift()!.text.length
        return { ...state, evidence, pendingTools, sourceSeq: event.seq }
      }
      let text = ''
      if (event.type === 'meeting/segment') text = `${event.data.speaker}: ${event.data.text}`
      else if (event.type === 'user/message' && ['user', 'compact-checkpoint'].includes(event.data.source.kind)) {
        const body = textBlocks(event.data.content)
        if (event.data.source.kind === 'user') {
          const preferences = replyPreferencesFromChat(body, state.replyPreferences)
          if (preferences) state = { ...state, replyPreferences: preferences }
        }
        if (body) text = `User background: ${body}`
      } else if (event.type === 'assistant/message') {
        const body = textBlocks(event.data.message.content)
        if (body) text = `Chat response (check claims against project sources): ${body}`
      }
      text = safeContext(text)
      return text ? { ...state, sourceText: `${state.sourceText}\n${text}`.slice(-maxChars), sourceSeq: event.seq,
        ...event.type === 'meeting/segment' ? {} : { chatText: `${state.chatText ?? ''}\n${text}`.slice(-maxChars) } } : state
    },
  }
}
