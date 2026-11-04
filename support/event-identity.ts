import type { SessionEvent } from '@deepseek-ai/dsh-session/types'

/**
 * DSH's V3→V4 migration prefixes retained external events with `plugin:`.
 * Project the old meeting identity for this plugin without changing durable coordinates or files.
 */
export function meetingEventIdentity(event: SessionEvent): SessionEvent {
  if (!event.type.startsWith('plugin:meeting/') && !event.type.startsWith('plugin:meeting-assistant/')) return event
  return { ...event, type: event.type.slice('plugin:'.length) } as SessionEvent
}
