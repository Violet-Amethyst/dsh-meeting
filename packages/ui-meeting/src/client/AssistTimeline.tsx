/** One chronological list, not independent transcript and suggestion scroll panes. */
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import type { AssistantTimelineItem } from './assist-contract.ts'
import { AssistAIBubble, AssistHumanBubble } from './AssistBubble.tsx'
import css from './assist.module.css'

/** @param props - ordered mixed items and copy. @returns the shared visual timeline. */
export function AssistTimeline({ items, t }: PropsLocale<'meeting'> & { items: readonly AssistantTimelineItem[] }) {
  return <div className={css.timeline} data-assist-timeline>
    {items.map(item => item.kind === 'human'
      ? <AssistHumanBubble key={`human:${item.id}`} item={item} t={t} />
      : <AssistAIBubble key={`ai:${item.id}`} item={item} t={t} />)}
  </div>
}
