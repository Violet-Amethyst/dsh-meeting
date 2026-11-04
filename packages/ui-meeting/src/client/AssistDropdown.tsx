/** Compact meeting choice whose menu opens below its trigger. */
import { useState } from 'react'
import { Menu, type MenuEntry } from '@deepseek-ai/dsh-client-ui-primitives'
import css from './assist.module.css'

/** @param props - visible value, menu entries and committed choice. @returns an anchored choice button. */
export function AssistDropdown({ label, value, selectedId, items, onSelect, disabled = false }: {
  label: string
  value: string
  selectedId: string
  items: readonly MenuEntry[]
  onSelect: (id: string) => void
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  return <Menu open={open} portal side="bottom" compact items={items} selectedId={selectedId}
    onClose={() => { setOpen(false) }} onSelect={(id) => { setOpen(false); onSelect(id) }}
    anchor={<button type="button" className={css.choice} aria-label={label} aria-expanded={open} disabled={disabled}
      onClick={() => { setOpen(value => !value) }}>
      <span className={css.choiceLabel}>{label}</span><span className={css.choiceValue}>{value}</span>
      <span aria-hidden="true" className={css.chevron} />
    </button>} />
}
