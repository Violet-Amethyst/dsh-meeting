import { symbols } from '@deepseek-ai/cordis'

/** Meeting-owned informational vocabulary that stock DSH can retain without the plugin. */
export function isMeetingEvent(event) {
  return event.type.startsWith('meeting/') || event.type.startsWith('meeting-assistant/')
}
/** Preserve live frozen events; add compatibility metadata only to their stored copies. */
export function compatibleEvents(events) {
  return events.map(event => isMeetingEvent(event) && event.ignorable !== true
    ? { ...event, ignorable: true } : event)
}
/**
 * DSH 0.2.1's JSONL provider routes live batches internally, bypassing public handle.append.
 * Adapt its shared persistBatch carrier so both explicit appends and live writes are marked.
 * The exact-version peer requirement pins this provider adapter; other providers fail at load.
 */
export function installMeetingPersistence(ctx) {
  const traced = ctx.sessionPersistence
  const persistence = traced[symbols.original] ?? traced
  const original = persistence.persistBatch
  if (typeof original !== 'function') throw new Error('Meeting mode requires the DSH 0.2.1 JSONL persistence provider')
  ctx.effect(() => {
    const adapted = function (header, events, ...options) {
      return original.call(this, header, compatibleEvents(events), ...options)
    }
    persistence.persistBatch = adapted
    return () => { if (persistence.persistBatch === adapted) persistence.persistBatch = original }
  }, 'meeting: JSONL event compatibility')
}
