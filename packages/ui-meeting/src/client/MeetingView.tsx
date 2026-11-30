/** The conversation's meeting view: durable transcript rows plus the live partial line. */
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { ConvViewProps } from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { InjectFace, PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import type { MeetingViewInjected } from './face.ts'
import type { MeetingTranscript } from './meeting-contract.ts'
import type {} from './locales.ts'
import { speechTextSeparator } from '../../../meeting-controller/src/speech-turns.ts'
import css from './meeting.module.css'
import { transcriptRows, type TranscriptRow } from './meeting-turn-model.ts'
import { MeetingPlayerBar, useMeetingPlayer, type MeetingPlayer, type RecordingSource } from './MeetingPlayer.tsx'
import { speakerColorClass } from './speaker-color.ts'
import { requestDownload, saveRecording } from './meeting-download.ts'

export { transcriptRows, type TranscriptRow } from './meeting-turn-model.ts'

/** View owner props, the transcript hook, live state, and copy. */
export type MeetingViewProps = ConvViewProps & InjectFace<MeetingViewInjected> & PropsLocale<'meeting'> & {
  /** Ask the Host to re-transcribe one stopped meeting's saved recording. */
  readonly onRefine?: (meetingId: string) => void
  /** Saved recordings of this Session; absent hides the audio actions. */
  readonly recordings?: RecordingSource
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

function speakerLabel(speaker: string, me: string): string {
  return speaker === 'me' ? me : speaker.replace(/^S(\d+)$/, 'Speaker $1')
}

function saveTranscript(rows: readonly TranscriptRow[], startedAt: number, me: string): void {
  const when = new Date(startedAt)
  const date = `${when.getFullYear()}-${pad(when.getMonth() + 1)}-${pad(when.getDate())}`
  const time = `${pad(when.getHours())}${pad(when.getMinutes())}${pad(when.getSeconds())}`
  const lines = rows.filter(row => row.text.trim())
    .map(row => `[${formatClock(row.startMs)}] ${speakerLabel(row.speaker, me)}  ${row.text.trim()}`)
  const url = URL.createObjectURL(new Blob([lines.join('\n\n'), '\n'], { type: 'text/plain;charset=utf-8' }))
  try { requestDownload(url, `meeting-${date}-${time}-transcript.txt`) }
  finally { setTimeout(() => URL.revokeObjectURL(url), 30_000) }
}

/**
 * Render every meeting of the Session, newest last, following the live partial while recording.
 * @param props - transcript snapshot hook, live state hook, and copy.
 * @returns the view.
 */
export function MeetingView({ useTranscript, useMeetingState, onRefine, recordings, t }: MeetingViewProps): ReactNode {
  const snapshot = useTranscript(value => value)
  const live = useMeetingState(value => value)
  const end = useRef<HTMLDivElement>(null)
  const lastCount = snapshot.meetings.reduce((sum, meeting) => sum + meeting.segments.length, 0)
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [lastCount, live.partials])
  const stopped = snapshot.meetings.filter(meeting => meeting.stoppedAt !== undefined).length
  const player = useMeetingPlayer(snapshot.meetings, recordings, `${String(stopped)}:${live.phase}`)
  const view = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (player.activeKey !== undefined) view.current?.querySelector('[data-playing="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [player.activeKey])
  if (snapshot.meetings.length === 0 && live.info === undefined) {
    return <div className={css.emptyView} data-meeting-view><p>{t('noTranscript')}</p></div>
  }
  const activeId = live.phase === 'recording' ? live.info?.id : undefined
  return <div ref={view} className={css.view} data-meeting-view>
    <MeetingPlayerBar player={player} t={t} />
    {snapshot.meetings.map(meeting => <MeetingBlock key={meeting.meetingId} meeting={meeting} live={meeting.meetingId === activeId} player={player} t={t}
      {...recordings === undefined ? {} : { recordings }} {...onRefine === undefined ? {} : { onRefine }}>
      {meeting.meetingId === activeId && live.partials.map(partial => <p key={partial.source} className={css.rowPartial}>
        <span className={[css.speaker, speakerColorClass(partial.speaker)].join(' ')}>{speakerLabel(partial.speaker, t('me'))}</span>
        <span className={css.text}>{partial.text}</span>
      </p>)}
    </MeetingBlock>)}
    <div ref={end} />
  </div>
}

function MeetingBlock({ meeting, live, player, children, onRefine, recordings, t }: {
  meeting: MeetingTranscript; live: boolean; player: MeetingPlayer; children: ReactNode; onRefine?: (meetingId: string) => void
  recordings?: RecordingSource; t: MeetingViewProps['t']
}): ReactNode {
  const rows = useMemo(() => transcriptRows(meeting.segments), [meeting.segments])
  const playable = player.canPlay(meeting.meetingId)
  const activeKey = player.meetingId === meeting.meetingId ? player.activeKey : undefined
  const hasTranscript = rows.some(row => row.text.trim())
  const recordingUrl = playable ? recordings?.downloadUrl(meeting.meetingId) : undefined
  const [downloadError, setDownloadError] = useState<string | undefined>()
  return <section className={css.meeting} data-meeting-id={meeting.meetingId}>
    <header className={css.meetingHeader}>
      <div className={css.meetingDetails}>
        <span className={live ? css.recordingDot : css.idleDot} aria-hidden="true" />
        <span>{meeting.providerLabel}</span>
        <span className={css.muted}>{t('durationLabel', { time: new Date(meeting.startedAt).toLocaleTimeString() })}</span>
        {meeting.stoppedAt !== undefined && <span className={css.muted}>{t('stopped')}</span>}
        {playable && <button type="button" className={css.playMeeting} onClick={() => {
          if (player.meetingId === meeting.meetingId && player.playing) player.toggle()
          else player.playFrom(meeting.meetingId, 0)
        }}>{t(player.meetingId === meeting.meetingId && player.playing ? 'playerPause' : 'playerPlayRecording')}</button>}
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
      </div>
      {(hasTranscript || recordingUrl !== undefined) && <div className={css.meetingDownloads}>
        {recordingUrl !== undefined && <button type="button" className={css.playMeeting} onClick={() => {
          setDownloadError(undefined)
          void saveRecording(recordingUrl).catch((error: unknown) => {
            setDownloadError(error instanceof Error ? error.message : String(error))
          })
        }}>{t('downloadRecording')}</button>}
        {hasTranscript && <button type="button" className={css.playMeeting} onClick={() => {
          saveTranscript(rows, meeting.startedAt, t('me'))
        }}>{t('downloadTranscript')}</button>}
      </div>}
      {downloadError !== undefined && <p className={css.playerError} role="alert">{t('recordingFailed', { message: downloadError })}</p>}
    </header>
    {rows.map(row => <p key={row.key} className={row.speaker === 'me' ? css.rowMe : css.row} data-active={row.parts.some(part => part.key === activeKey)}>
      {playable
        ? <button type="button" className={css.clockButton} aria-label={t('playerPlayFrom', { time: formatClock(row.startMs) })} onClick={() => { player.playFrom(meeting.meetingId, row.startMs) }}>{formatClock(row.startMs)}</button>
        : <span className={css.clock}>{formatClock(row.startMs)}</span>}
      <span className={[css.speaker, speakerColorClass(row.speaker)].join(' ')}>{speakerLabel(row.speaker, t('me'))}</span>
      <span className={css.text}>{row.parts.map((part, index) => <Fragment key={part.key}>
        {index > 0 && speechTextSeparator(row.parts[index - 1]?.text ?? '', part.text)}
        <span
          className={[playable ? css.sentence : undefined, part.key === activeKey ? css.sentenceActive : undefined].filter(value => value !== undefined).join(' ') || undefined}
          data-playing={part.key === activeKey}
          onClick={playable ? () => { if (window.getSelection()?.isCollapsed !== false) player.playFrom(meeting.meetingId, part.startMs) } : undefined}
        >{part.text.trim()}</span>
      </Fragment>)}</span>
    </p>)}
    {children}
  </section>
}
