/** Meeting-aware assistance; mounting grants inference permission but never starts capture. */
import { useEffect, useMemo, useState } from 'react'
import type { ModelCatalog } from '@deepseek-ai/dsh-api-session-controller/types'
import type { AssistantModelSelection, AssistantSnapshot } from '@deepseek-ai/dsh-api-meeting-controller/types'
import type { ConvViewProps } from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { HostObservable, InjectFace, PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import type { MeetingSnapshot } from './meeting-contract.ts'
import type { AssistantRecords } from './assist-contract.ts'
import { assistTimeline } from './meeting-turn-model.ts'
import { AssistModelSelect } from './AssistModelSelect.tsx'
import { AssistToolbar } from './AssistToolbar.tsx'
import { AssistTimeline } from './AssistTimeline.tsx'
import css from './assist.module.css'

/** Both views receive the identical transcript source; private outputs have their own source. */
export interface AssistViewInjected {
  readonly hooks: {
    readonly transcript: HostObservable<MeetingSnapshot>
    readonly assistantRecords: HostObservable<AssistantRecords>
    readonly assistant: HostObservable<AssistantSnapshot>
  }
  readonly live?: {
    readonly mount: () => () => void
    readonly setMode: (mode: 'observe' | 'instant') => Promise<void>
    readonly loadModels: () => Promise<ModelCatalog>
    readonly selectModel: (selection: AssistantModelSelection | null) => Promise<void>
    readonly testQuestion?: (text: string) => Promise<void>
  }
}
/** Props assembled by the session-scoped conversation view slot. */
export type AssistViewProps = ConvViewProps & InjectFace<AssistViewInjected> & PropsLocale<'meeting'>

/** @param props - shared meeting facts, private records, view preference and copy. @returns the Assist page. */
export function AssistView({ useTranscript, useAssistantRecords, useAssistant, live, t }: AssistViewProps) {
  useEffect(() => live?.mount(), [live])
  const [catalog, setCatalog] = useState<ModelCatalog | null>(null)
  const [catalogError, setCatalogError] = useState<string | null>(null)
  const [testText, setTestText] = useState('')
  const [testBusy, setTestBusy] = useState(false)
  const [testError, setTestError] = useState<string | null>(null)
  useEffect(() => {
    if (!live) return
    let active = true
    void live.loadModels().then((value) => { if (active) { setCatalog(value); setCatalogError(null) } },
      (error: unknown) => { if (active) setCatalogError(String(error)) })
    return () => { active = false }
  }, [live])
  const snapshot = useTranscript(value => value)
  const records = useAssistantRecords(value => value)
  const assistant = useAssistant(value => value)
  const mode = assistant.mode
  const items = useMemo(() => assistTimeline(snapshot, records), [snapshot, records])
  return <section className={css.view} data-assist-view>
    <AssistToolbar mode={mode} connected={live !== undefined} setMode={(value) => { void live?.setMode(value) }} t={t}>
      {live && <AssistModelSelect assistant={assistant} catalog={catalog} select={live.selectModel} t={t} />}
    </AssistToolbar>
    <p className={css.empty}>{t('assistContext', { count: assistant.contextSources ?? 0 })}<br />{t('assistReplyStyle', { sentences: assistant.replyPreferences?.maxSentences ?? 4, words: assistant.replyPreferences?.maxWords ?? 65 })}</p>
    {live?.testQuestion && <details className={css.textTest}>
      <summary>{t('assistTextTest')}</summary>
      <textarea aria-label={t('assistTestQuestion')} value={testText} maxLength={4000} onChange={event => setTestText(event.target.value)} />
      <button type="button" disabled={testBusy || !testText.trim()} onClick={() => {
        setTestBusy(true); setTestError(null)
        void live.testQuestion!(testText).then(() => setTestText('')).catch(error => setTestError(String(error))).finally(() => setTestBusy(false))
      }}>{t('assistTestSend')}</button>
      {testError && <p role="alert">{testError}</p>}
    </details>}
    {catalogError && <p role="alert">{catalogError}</p>}
    {assistant.error && <p role="alert">{assistant.error}</p>}
    {items.length === 0 && <p className={css.empty}>{t('assistEmpty')}</p>}
    <AssistTimeline items={items} t={t} />
  </section>
}
