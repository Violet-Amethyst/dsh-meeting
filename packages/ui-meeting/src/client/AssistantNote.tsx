/** Movable Session background viewer; manual saves pin the shared background in either mode. */
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Button } from '@deepseek-ai/dsh-client-ui-primitives'
import type { HostObservable, InjectFace, PropsLocale, PropsRuntime, PropsStore } from '@deepseek-ai/dsh-client-ui-slots'
import type { AssistantSnapshot } from '@deepseek-ai/dsh-api-meeting-controller/types'
import type { createNoteStore } from './note-store.ts'
import css from './note.module.css'

/** Shared Host data and narrow user commands. */
export interface AssistantNoteInjected {
  readonly hooks: { readonly assistant: HostObservable<AssistantSnapshot> }
  readonly mount: () => () => void
  readonly save: (text: string) => Promise<void>
  readonly refresh: () => Promise<void>
}

/** Orb diameter in pixels; the panel opens beside it and the default position sits this far from the right edge plus a margin. */
const ORB_SIZE = 48
const DEFAULT_RIGHT_OFFSET = 88

/** Which way the panel opens from the orb. */
export interface NotePlacement {
  readonly side: 'left' | 'right'
  readonly vertical: 'up' | 'down'
}

/**
 * Open the panel toward the larger free area around the orb, so it travels with the orb instead of covering a fixed region.
 * @param position - stored orb position; `x === 0` means the default right-edge placement.
 * @param viewport - current window size.
 * @returns the horizontal and vertical opening direction.
 */
export function notePlacement(position: { x: number; y: number }, viewport: { width: number; height: number }): NotePlacement {
  const left = position.x === 0 ? viewport.width - DEFAULT_RIGHT_OFFSET : position.x
  return {
    side: left + ORB_SIZE / 2 > viewport.width / 2 ? 'left' : 'right',
    vertical: position.y + ORB_SIZE / 2 > viewport.height / 2 ? 'up' : 'down',
  }
}

/** @param props - Session background, viewing state and localized controls. @returns a floating Note, persistent across view changes. */
export function AssistantNote(props: InjectFace<AssistantNoteInjected> & PropsStore<ReturnType<typeof createNoteStore>> & PropsLocale<'meeting'> & PropsRuntime<'conversation.session.header.actions'>) {
  const recorded = props.useSessions(value => (value.byId[props.sessionId]?.projectionValues?.meeting?.meetingCount ?? 0) > 0)
  const prepared = props.useMeetingDrafts?.(value => value.includes(props.sessionId)) ?? false
  return recorded || prepared ? <NoteBody {...props} /> : null
}

function NoteBody({ useAssistant, mount, save, refresh, useStore, actions, t }: InjectFace<AssistantNoteInjected> & PropsStore<ReturnType<typeof createNoteStore>> & PropsLocale<'meeting'>) {
  const snapshot = useAssistant(value => value)
  const position = useStore(value => value.position)
  const open = useStore(value => value.open)
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [size, setSize] = useState<{ x: number; y: number; width: number; height: number } | null>(null)
  const drag = useRef<{ x: number; y: number; left: number; top: number; moved: boolean }>()
  const resize = useRef<{
    corner: 'left' | 'right'
    x: number
    y: number
    left: number
    top: number
    width: number
    height: number
    rootLeft: number
    rootTop: number
  }>()
  const root = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLElement>(null)
  useEffect(mount, [mount])
  const refreshingFrom = useRef<number | null>(null)
  useEffect(() => {
    if (refreshingFrom.current !== null && snapshot.note.version > refreshingFrom.current) {
      setDraft(null)
      refreshingFrom.current = null
    }
  }, [snapshot.note.version])
  const style = { '--note-x': position.x === 0 ? `calc(100vw - ${String(DEFAULT_RIGHT_OFFSET)}px)` : `${position.x}px`, '--note-y': `${position.y}px` } as CSSProperties
  const placement = notePlacement(position, { width: window.innerWidth, height: window.innerHeight })
  const resizeHandle = (corner: 'left' | 'right') => <button type="button" className={css.resizeHandle}
    data-corner={corner} aria-label={t(corner === 'left' ? 'noteResizeLeft' : 'noteResizeRight')}
    onPointerDown={(event) => {
      const box = panel.current?.getBoundingClientRect()
      const origin = root.current?.getBoundingClientRect()
      if (!box || !origin) return
      resize.current = { corner, x: event.clientX, y: event.clientY, left: box.left, top: box.top,
        width: box.width, height: box.height, rootLeft: origin.left, rootTop: origin.top }
      event.currentTarget.setPointerCapture(event.pointerId)
      event.preventDefault()
    }}
    onPointerMove={(event) => {
      const start = resize.current
      if (!start || event.buttons !== 1) return
      const moved = event.clientX - start.x
      const available = placement.side === 'left' ? start.rootLeft - 20 : window.innerWidth - start.rootLeft - ORB_SIZE - 20
      const width = Math.max(280, Math.min(start.width + (corner === 'right' ? moved : -moved), available))
      const desiredLeft = corner === 'right' ? start.left : start.left + start.width - width
      const besideOrb = placement.side === 'left' ? Math.min(desiredLeft, start.rootLeft - width - 12)
        : Math.max(desiredLeft, start.rootLeft + ORB_SIZE + 12)
      const left = Math.max(8, Math.min(besideOrb, window.innerWidth - width - 8))
      const height = Math.max(180, Math.min(start.height + event.clientY - start.y, window.innerHeight - start.top - 8))
      setSize({ x: left - start.rootLeft, y: start.top - start.rootTop, width, height })
    }}
    onPointerUp={() => { resize.current = undefined }} onPointerCancel={() => { resize.current = undefined }} />
  return <div ref={root} className={css.root} style={style} data-assistant-note>
    <button type="button" className={css.orb} aria-label={t('noteTitle')} aria-expanded={open}
      onPointerDown={(event) => {
        const box = event.currentTarget.getBoundingClientRect()
        drag.current = { x: event.clientX, y: event.clientY, left: box.left, top: box.top, moved: false }
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerMove={(event) => {
        const start = drag.current
        if (!start || event.buttons !== 1) return
        const dx = event.clientX - start.x, dy = event.clientY - start.y
        if (Math.abs(dx) + Math.abs(dy) > 5) start.moved = true
        if (start.moved) actions.move({
          x: Math.max(8, Math.min(window.innerWidth - 64, start.left + dx)),
          y: Math.max(8, Math.min(window.innerHeight - 64, start.top + dy)),
        })
      }}
      onClick={() => { if (!drag.current?.moved) actions.toggle(); drag.current = undefined }}
      onPointerCancel={() => { drag.current = undefined }}
    ><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="3" width="14" height="18" rx="3" /><path d="M9 8h6M9 12h6M9 16h3" /></svg></button>
    {open && <section ref={panel} className={css.panel} data-side={placement.side} data-vertical={placement.vertical}
      style={size ? { left: size.x, right: 'auto', top: size.y, bottom: 'auto', width: size.width, height: size.height, maxHeight: 'none' } : undefined}
      role="dialog" aria-label={t('noteTitle')} onKeyDown={(event) => { if (event.key === 'Escape') actions.toggle() }}>
      <p className={css.srOnly} role="status">{snapshot.noteUpdating ? t('noteUpdating')
        : snapshot.note.version === 0 ? t('noteUnprepared')
          : snapshot.note.pinned ? t('notePinned', { version: String(snapshot.note.version) })
            : snapshot.mode === 'instant' ? t('noteLocked') : t('noteSaved', { version: String(snapshot.note.version) })}</p>
      <textarea aria-label={t('noteTitle')} value={draft ?? snapshot.note.text} disabled={saving || snapshot.noteUpdating} placeholder={t('noteEmpty')} onChange={(event) =>{  setDraft(event.target.value) }} />
      {(error || snapshot.error) && <p role="alert">{error || snapshot.error}</p>}
      <footer>
        <Button variant="outline" disabled={saving || snapshot.noteUpdating} onClick={() => {
          setError(''); refreshingFrom.current = snapshot.note.version
          void refresh().catch((reason: unknown) => { refreshingFrom.current = null; setError(String(reason)) })
        }}>{t('noteRefresh')}</Button>
        <Button variant="primary" disabled={saving || snapshot.noteUpdating || (draft === null && snapshot.note.pinned === true)} onClick={() => {
          setSaving(true); setError('')
          void save(draft ?? snapshot.note.text).then(
            () => { setDraft(null) }, (reason: unknown) => { setError(String(reason)) },
          ).finally(() => { setSaving(false) })
        }}>{t('keySave')}</Button>
      </footer>
      {resizeHandle('left')}{resizeHandle('right')}
    </section>}
  </div>
}
