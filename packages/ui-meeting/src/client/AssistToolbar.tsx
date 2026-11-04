/** Shared assistant mode and model-route status. */
import type { ReactNode } from 'react'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import type { AssistMode } from './assist-contract.ts'
import { AssistDropdown } from './AssistDropdown.tsx'
import css from './assist.module.css'

/** @param props - mode preference, explicit setter, and localized copy. @returns the toolbar. */
export function AssistToolbar({ mode, setMode, connected, children, t }: PropsLocale<'meeting'> & {
  children?: ReactNode
  connected?: boolean
  mode: AssistMode
  setMode: (mode: AssistMode) => void
}) {
  return <header className={css.toolbar}>
    <span role="status">{t(connected ? 'assistRunning' : 'assistUnavailable')}</span>
    <div className={css.controls}>
      <AssistDropdown label={t('assistMode')} value={t(mode === 'observe' ? 'assistObserve' : 'assistInstant')}
        selectedId={mode} items={[{ id: 'observe', label: t('assistObserve') }, { id: 'instant', label: t('assistInstant') }]}
        onSelect={(id) => { if (id === 'observe' || id === 'instant') setMode(id) }} />
      {children}
    </div>
  </header>
}
