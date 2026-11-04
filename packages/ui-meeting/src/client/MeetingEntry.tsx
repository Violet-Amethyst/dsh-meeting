/** The guide entry reopens an existing meeting or creates a meeting Session without acquiring audio. */
import { useRef, useState } from 'react'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import { MeetingIcon } from './MeetingIcon.tsx'
import css from './MeetingEntry.module.css'

/** Private actions supplied by this plugin's registration. */
export interface MeetingEntryInjected {
  createMeeting: () => Promise<void>
}

/** Render the meeting guide's explicit creation action and any failure. */
export function MeetingEntry({ title, description, createMeeting }:
  PropsRuntime<'sidebar.right.tab.guide.entry'> & MeetingEntryInjected) {
  const inFlight = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return <>
    <button type="button" className={css.entry} data-sidebar-right-guide-entry="meeting" disabled={busy}
      onClick={() => {
        if (inFlight.current) return
        inFlight.current = true
        setBusy(true)
        setError(null)
        void createMeeting().catch((cause: unknown) => {
          setError(cause instanceof Error ? cause.message : String(cause))
        }).finally(() => { inFlight.current = false; setBusy(false) })
      }}>
      <MeetingIcon size={26} />
      <span><span className={css.title}>{title}</span>
        {description !== undefined && <span className={css.description}>{description}</span>}</span>
    </button>
    {error !== null && <div role="alert">{error}</div>}
  </>
}
