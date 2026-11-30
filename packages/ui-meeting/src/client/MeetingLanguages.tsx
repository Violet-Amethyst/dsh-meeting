import { useId, useState } from 'react'
import { Button } from '@deepseek-ai/dsh-client-ui-primitives'
import { isSpeechLanguage } from '../../../asr/asr/src/languages.ts'
import type { MeetingTabProps } from './MeetingTab.tsx'
import css from './meeting.module.css'

const BASE = ['auto', 'en', 'zh']
const LANGUAGE_KEY = 'dsh-meeting:language'
const ADDED_KEY = 'dsh-meeting:added-languages'

export function rememberedLanguage(): string | undefined {
  try {
    const code = globalThis.localStorage?.getItem(LANGUAGE_KEY)
    return isSpeechLanguage(code) ? code : undefined
  } catch { return undefined }
}

export function rememberLanguage(code: string): void {
  try { globalThis.localStorage?.setItem(LANGUAGE_KEY, code) }
  catch { /* The current selection still applies when storage is blocked. */ }
}

function rememberedAdditions(): string[] {
  try {
    const stored: unknown = JSON.parse(globalThis.localStorage?.getItem(ADDED_KEY) ?? '[]')
    return Array.isArray(stored) ? [...new Set(stored.filter(isSpeechLanguage))].filter(code => !BASE.includes(code)) : []
  } catch { return [] }
}

const searchKey = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

/** Search and pin any language the current real-time model accepts. */
export function MeetingLanguages({ supported, selected, choose, disabled, configured, t }: {
  supported: readonly string[]
  selected: string | undefined
  choose: (code: string) => void
  disabled: boolean
  configured: boolean
  t: MeetingTabProps['t']
}) {
  const [added, setAdded] = useState(rememberedAdditions)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const listId = useId()
  const locale = t('language') === '语言' ? 'zh-CN' : 'en'
  const names = new Intl.DisplayNames(locale, { type: 'language' })
  const english = new Intl.DisplayNames('en', { type: 'language' })
  const label = (code: string) => code === 'auto' ? t('language_auto')
    : code === 'en' ? t('language_en') : code === 'zh' ? t('language_zh') : names.of(code) ?? code
  const pinned = [...new Set([...BASE, ...added.filter(code => supported.includes(code)), ...selected ? [selected] : []])]
  const available = supported.filter(code => !pinned.includes(code))
  const search = searchKey(query)
  const shortSearch = /^[a-z]{2,3}$/u.test(search)
  const matches = (value: string) => shortSearch ? searchKey(value).startsWith(search) : searchKey(value).includes(search)
  const matching = available.map(code => ({
    code, title: label(code), native: new Intl.DisplayNames(code, { type: 'language' }).of(code) ?? code,
  })).filter(({ code, title, native }) => [code, title, native, english.of(code) ?? code].some(matches))
    .sort((left, right) => left.title.localeCompare(right.title, locale))

  function add(code: string) {
    if (!available.includes(code)) return
    const next = [...added, code]
    setAdded(next)
    try { globalThis.localStorage?.setItem(ADDED_KEY, JSON.stringify(next)) }
    catch { /* The language is still pinned in this view. */ }
    choose(code)
    setOpen(false)
    setQuery('')
  }

  return <fieldset className={css.group} disabled={disabled || !configured}>
    <legend className={css.legend}>{t('language')}</legend>
    <div className={css.languageRow}>
      <div className={css.languageRow} role="radiogroup" aria-label={t('language')}>
        {pinned.map(code => <Button key={code} size="sm" variant={selected === code ? 'primary' : 'outline'}
          role="radio" aria-checked={selected === code} disabled={!supported.includes(code)}
          title={supported.includes(code) ? undefined : t('languageUnsupported')}
          onClick={() => choose(code)}>{label(code)}</Button>)}
      </div>
      <Button size="sm" variant="outline" aria-expanded={open && available.length > 0} aria-controls={listId}
        disabled={available.length === 0} title={available.length === 0 ? t('languageNoMore') : undefined}
        onClick={() => { setOpen(value => !value); setQuery('') }}>+ {t('languageAdd')}</Button>
    </div>
    {!configured && <small className={css.muted}>{t('languagePickProvider')}</small>}
    {configured && supported.length === 0 && <small className={css.muted}>{t('languageNoOptions')}</small>}
    {configured && selected === 'auto' && <small className={css.muted}>{t('languageAutoHint')}</small>}
    {open && available.length > 0 && <div id={listId} className={css.languagePicker}
      onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); setOpen(false) } }}>
      <input autoFocus type="search" aria-label={t('languageSearch')} placeholder={t('languageSearch')} value={query}
        onChange={event => setQuery(event.currentTarget.value)} />
      {matching.length === 0 ? <small className={css.muted} role="status">{t('languageNoMatch')}</small>
        : <ul>{matching.map(({code, title}) => <li key={code}>
          <button type="button" onClick={() => add(code)}>{title}<small>{code}</small></button>
        </li>)}</ul>}
    </div>}
  </fieldset>
}
