import { useCallback, useEffect, useId, useState } from 'react'
import { Button } from '@deepseek-ai/dsh-client-ui-primitives'
import type { MeetingVocabularySaveRequest, MeetingVocabularyTerm } from '@deepseek-ai/dsh-api-meeting-controller/types'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from './locales.ts'
import css from './vocabulary.module.css'

type VocabularyViewProps = PropsLocale<'meeting'> & {
  readonly vocabulary: {
    listVocabulary(): Promise<readonly MeetingVocabularyTerm[]>
    saveVocabularyTerm(request: MeetingVocabularySaveRequest): Promise<void>
    deleteVocabularyTerm(term: string): Promise<void>
  }
}

/** Edit the Host vocabulary shared by every meeting. */
export function VocabularyView({ vocabulary, t }: VocabularyViewProps) {
  const id = useId()
  const [terms, setTerms] = useState<readonly MeetingVocabularyTerm[]>()
  const [term, setTerm] = useState('')
  const [heardAs, setHeardAs] = useState('')
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState<string>()

  const update = useCallback(async (change?: () => Promise<void>) => {
    setBusy(true)
    setError(undefined)
    try {
      await change?.()
      setTerms(await vocabulary.listVocabulary())
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure))
    } finally {
      setBusy(false)
    }
  }, [vocabulary])
  useEffect(() => { void update() }, [update])

  const confirmed = terms?.filter(item => item.status === 'confirmed').length ?? 0
  return <div className={css.view} data-meeting-vocabulary>
    <header className={css.header}>
      <div>
        <h2>{t('vocabularyHeading')}</h2>
        <p>{t('vocabularyHint')}</p>
      </div>
      <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => { void update() }}>{t('vocabularyRefresh')}</Button>
    </header>
    <form className={css.form} onSubmit={event => {
      event.preventDefault()
      if (busy || term.trim() === '') return
      const aliases = heardAs.split(/[,，]/u).map(alias => alias.trim()).filter(alias => alias !== '')
      void update(async () => {
        await vocabulary.saveVocabularyTerm({ term: term.trim(), heardAs: aliases, status: 'confirmed' })
        setTerm('')
        setHeardAs('')
      })
    }}>
      <label htmlFor={`${id}-term`}>{t('vocabularyTerm')}
        <input id={`${id}-term`} value={term} maxLength={80} disabled={busy} onChange={event => setTerm(event.target.value)} required />
      </label>
      <label htmlFor={`${id}-aliases`}>{t('vocabularyHeardAs')}
        <input id={`${id}-aliases`} value={heardAs} disabled={busy} onChange={event => setHeardAs(event.target.value)} />
      </label>
      <Button type="submit" variant="primary" disabled={busy || term.trim() === ''}>{t('vocabularyAdd')}</Button>
    </form>
    {error !== undefined && <p className={css.error} role="alert">{t('vocabularyFailed', { message: error })}</p>}
    {terms === undefined && busy && <p className={css.status} role="status">{t('vocabularyLoading')}</p>}
    {terms?.length === 0 && <p className={css.status}>{t('vocabularyEmpty')}</p>}
    {terms !== undefined && terms.length > 0 && <>
      <p className={css.status}>{t('vocabulary', { count: String(confirmed) })}</p>
      <ul className={css.terms}>
        {terms.map(item => <li key={item.term} className={css.row}>
          <div>
            <p className={css.term}><strong>{item.term}</strong> <span data-confirmed={item.status === 'confirmed'}>{t(item.status === 'confirmed' ? 'vocabularyConfirmed' : 'vocabularyCandidate')}</span></p>
            {item.heardAs.length > 0 && <p>{t('vocabularyWas', { list: item.heardAs.join(', ') })}</p>}
          </div>
          <div className={css.actions}>
            {item.status === 'candidate' && <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => {
              void update(() => vocabulary.saveVocabularyTerm({ term: item.term, heardAs: item.heardAs, status: 'confirmed' }))
            }}>{t('vocabularyConfirm')}</Button>}
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => {
              void update(() => vocabulary.deleteVocabularyTerm(item.term))
            }}>{t('vocabularyDelete')}</Button>
          </div>
        </li>)}
      </ul>
    </>}
  </div>
}
