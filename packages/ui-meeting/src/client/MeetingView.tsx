/** The conversation's meeting view: durable transcript rows plus the live partial line. */
import { useEffect, useRef, type ReactNode } from 'react'
import type { ConvViewProps } from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { InjectFace, PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import type { MeetingViewInjected } from './face.ts'
import type { MeetingTranscript, MeetingTranscriptSegment } from './meeting-contract.ts'
import type {} from './locales.ts'
import css from './meeting.module.css'
import { orderedMeetingSegments } from './meeting-turn-model.ts'

/** View owner props, the transcript hook, live state, and copy. */
export type MeetingViewProps = ConvViewProps & InjectFace<MeetingViewInjected> & PropsLocale<'meeting'> & {
  /** Ask the Host to re-transcribe one stopped meeting's saved recording. */
  readonly onRefine?: (meetingId: string) => void
}

/** Consecutive segments of one speaker separated by at most this gap render as one row. */
const MERGE_GAP_MS = 2_000

/** One rendered row: consecutive same-speaker segments joined. */
export interface TranscriptRow {
  readonly key: string
  readonly speaker: string
  readonly startMs: number
  readonly text: string
}

const pad = (value: number): string => String(value).padStart(2, '0')

/**
 * Format a segment offset as `m:ss` or `h:mm:ss`.
 * @param ms - milliseconds since the channel began.
 * @returns clock text.
 */
export function formatClock(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor(seconds / 60) % 60
  return hours > 0 ? `${String(hours)}:${pad(minutes)}:${pad(seconds % 60)}` : `${String(minutes)}:${pad(seconds % 60)}`
}

/**
 * Merge segments into rows.
 * @param segments - one meeting's segments in log order; rows come out ordered by channel offset.
 * @returns rows, merging runs of one speaker whose segments follow each other closely.
 */
export function transcriptRows(segments: readonly MeetingTranscriptSegment[]): TranscriptRow[] {
  const rows: TranscriptRow[] = []
  let last: { row: TranscriptRow; endMs: number; source: string } | undefined
  for (const segment of orderedMeetingSegments(segments)) {
    const continues = last !== undefined && last.row.speaker === segment.speaker && last.source === segment.source
      && segment.startMs - last.endMs <= MERGE_GAP_MS
    if (last !== undefined && continues) {
      last.row = { ...last.row, text: `${last.row.text} ${segment.text}` }
      last.endMs = Math.max(last.endMs, segment.endMs)
      rows[rows.length - 1] = last.row
      continue
    }
    const row: TranscriptRow = { key: String(segment.seq), speaker: segment.speaker, startMs: segment.startMs, text: segment.text }
    rows.push(row)
    last = { row, endMs: segment.endMs, source: segment.source }
  }
  return rows
}

/** Speaker label classes: the base plus a stable colour per label. */
function speakerClasses(speaker: string): string {
  const palette = [css.speaker1, css.speaker2, css.speaker3, css.speaker4]
  const index = Number.parseInt(speaker.replace(/^S/u, ''), 10)
  const colour = speaker === 'me' ? css.speakerMe : palette[(Number.isFinite(index) && index > 0 ? index - 1 : 0) % palette.length]
  return [css.speaker, colour].filter(value => value !== undefined).join(' ')
}

/**
 * Render every meeting of the Session, newest last, following the live partial while recording.
 * @param props - transcript snapshot hook, live state hook, and copy.
 * @returns the view.
 */
export function MeetingView({ useTranscript, useMeetingState, onRefine, t }: MeetingViewProps): ReactNode {
  const snapshot = useTranscript(value => value)
  const live = useMeetingState(value => value)
  const end = useRef<HTMLDivElement>(null)
  const lastCount = snapshot.meetings.reduce((sum, meeting) => sum + meeting.segments.length, 0)
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [lastCount, live.partials])
  if (snapshot.meetings.length === 0 && live.info === undefined) {
    return <div className={css.emptyView} data-meeting-view><p>{t('noTranscript')}</p></div>
  }
  const activeId = live.phase === 'recording' ? live.info?.id : undefined
  return <div className={css.view} data-meeting-view>
    {snapshot.meetings.map(meeting => <MeetingBlock key={meeting.meetingId} meeting={meeting} live={meeting.meetingId === activeId} t={t} {...onRefine === undefined ? {} : { onRefine }}>
      {meeting.meetingId === activeId && live.partials.map(partial => <p key={partial.source} className={css.rowPartial}>
        <span className={speakerClasses(partial.speaker)}>{partial.speaker === 'me' ? t('me') : partial.speaker.replace(/^S(\d+)$/, 'Speaker $1')}</span>
        <span className={css.text}>{partial.text}</span>
      </p>)}
    </MeetingBlock>)}
    <div ref={end} />
  </div>
}

function MeetingBlock({ meeting, live, children, onRefine, t }: {
  meeting: MeetingTranscript; live: boolean; children: ReactNode; onRefine?: (meetingId: string) => void; t: MeetingViewProps['t']
}): ReactNode {
  return <section className={css.meeting} data-meeting-id={meeting.meetingId}>
    <header className={css.meetingHeader}>
      <span className={live ? css.recordingDot : css.idleDot} aria-hidden="true" />
      <span>{meeting.providerLabel}</span>
      <span className={css.muted}>{t('durationLabel', { time: new Date(meeting.startedAt).toLocaleTimeString() })}</span>
      {meeting.stoppedAt !== undefined && <span className={css.muted}>{t('stopped')}</span>}
      {meeting.error !== undefined && <span className={css.error}>{meeting.error}</span>}
      {meeting.refinement?.state === 'running' && <span className={css.muted} role="status">{t('refineRunning', { provider: meeting.refinement.providerLabel })}</span>}
      {meeting.refinement?.state === 'done' && <span className={css.muted}>{meeting.refinement.upToMs === undefined
        ? t('refineDone', { provider: meeting.refinement.providerLabel })
        : t('refineUpTo', { provider: meeting.refinement.providerLabel, time: formatClock(meeting.refinement.upToMs) })}</span>}
      {meeting.stoppedAt !== undefined && meeting.refinement?.state !== 'running' && onRefine !== undefined
        && <button type="button" className={css.muted} onClick={() => { onRefine(meeting.meetingId) }}>{t('refineButton')}</button>}
      {meeting.refinement?.state === 'failed' && <span className={css.error}>{t('refineFailed', { message: meeting.refinement.error ?? '' })}</span>}
      {meeting.correction?.upToMs !== undefined && <span className={css.muted}>{t('correctedUpTo', { time: formatClock(meeting.correction.upToMs) })}</span>}
      {meeting.correction?.state === 'failed' && <span className={css.error}>{t('correctFailed', { message: meeting.correction.error ?? '' })}</span>}
    </header>
    {transcriptRows(meeting.segments).map(row => <p key={row.key} className={row.speaker === 'me' ? css.rowMe : css.row}>
      <span className={css.clock}>{formatClock(row.startMs)}</span>
      <span className={speakerClasses(row.speaker)}>{row.speaker === 'me' ? t('me') : row.speaker.replace(/^S(\d+)$/, 'Speaker $1')}</span>
      <span className={css.text}>{row.text}</span>
    </p>)}
    {children}
  </section>
}
