/** Separate human and private-AI renderers for the mixed Assist timeline. */
import { useMemo } from 'react'
import { MarkdownText } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import type { MeetingTurnItem, AssistantSuggestionItem, AssistantObservationItem } from './assist-contract.ts'
import { speakerColorClass } from './speaker-color.ts'
import css from './assist.module.css'

/** @param props - a grouped human turn and copy. @returns a left-aligned human bubble, including the user. */
export function AssistHumanBubble({ item, t }: PropsLocale<'meeting'> & { item: MeetingTurnItem }) {
  const { speaker } = item.group.segments[0]
  const label = speaker === 'me' ? t('me') : speaker.replace(/^S(\d+)$/, 'Speaker $1') || t('assistUnknown')
  return <article className={`${css.human} ${speakerColorClass(speaker)}`} data-assist-side="human" data-assist-speaker={speaker === 'me' ? 'me' : 'other'} data-assist-id={item.id}>
    <header><strong>{label}</strong>
      <time dateTime={new Date(item.createdAt).toISOString()}>{new Date(item.createdAt).toLocaleTimeString()}</time></header>
    <p>{item.group.text}</p>
  </article>
}

/** @param props - private output, never appended as spoken transcript. @returns a right-aligned AI bubble rendering the reply as Markdown. */
export function AssistAIBubble({ item, t }: PropsLocale<'meeting'> & { item: AssistantSuggestionItem | AssistantObservationItem }) {
  // Stable labels keep the streaming Markdown parser incremental across chunks.
  const labels = useMemo(() => ({ code: { copyLabel: t('assistCodeCopy'), copiedLabel: t('assistCodeCopied') }, footnotes: t('assistFootnotes') }), [t])
  return <article className={css.ai} data-assist-side="ai" data-assist-id={item.id}>
    <header><strong>{t('assistAI')}</strong>
      <time dateTime={new Date(item.createdAt).toISOString()}>{new Date(item.createdAt).toLocaleTimeString()}</time></header>
    <div className={css.aiBody}>
      <MarkdownText text={item.text} streaming={item.status === 'pending'} variant="compact" labels={labels} />
    </div>
    <small>{t(item.kind === 'observation' ? 'assistObserve' : 'assistInstant')} · {t(`assistStatus_${item.status}`)}</small>
  </article>
}
