/** Recording playback for the meeting view: one audio element, a sticky control bar, and the sentence being played. */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { MeetingRecordingInfo } from '@deepseek-ai/dsh-api-meeting-controller/types'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import type { MeetingTranscript } from './meeting-contract.ts'
import type {} from './locales.ts'
import css from './meeting.module.css'
import { playbackTimeline, sentenceIndexAt, type TranscriptPart } from './meeting-turn-model.ts'

const SPEEDS = [1, 1.25, 1.5, 2] as const

/** Where saved recordings come from. */
export interface RecordingSource {
  /** @returns this Session's saved recordings, oldest first. */
  list(): Promise<readonly MeetingRecordingInfo[]>
  /** @param meetingId - a saved recording. @returns its same-origin playback URL. */
  url(meetingId: string): string
  /** @param meetingId - a saved recording. @returns its same-origin download URL. */
  downloadUrl(meetingId: string): string
}

/** Playback state and actions shared by the bar and the transcript rows. */
export interface MeetingPlayer {
  readonly audio: RefObject<HTMLAudioElement | null>
  readonly recordings: readonly MeetingRecordingInfo[]
  readonly meetingId: string | undefined
  readonly src: string | undefined
  readonly activeKey: string | undefined
  readonly playing: boolean
  readonly oneByOne: boolean
  readonly error: string | undefined
  readonly setOneByOne: (value: boolean) => void
  readonly choose: (meetingId: string) => void
  readonly canPlay: (meetingId: string) => boolean
  readonly playFrom: (meetingId: string, ms: number) => void
  readonly step: (direction: 1 | -1) => void
  readonly toggle: () => void
  readonly audioEvents: {
    readonly onLoadedMetadata: () => void
    readonly onPlay: () => void
    readonly onPause: () => void
    /** Re-reads the position, here or on any later time update, to move the highlight and honour a one-by-one stop. */
    readonly onSeeked: () => void
    readonly onError: () => void
  }
}

const positionOf = (audio: HTMLAudioElement | null): number => (audio?.currentTime ?? 0) * 1000

/**
 * Own playback for one Session.
 * @param meetings - the Session's meetings, whose segments share the recording's timeline.
 * @param source - saved recordings; absent disables playback.
 * @param reloadKey - changes when the recording list may have changed.
 * @returns state and actions for {@link MeetingPlayerBar} and the transcript rows.
 */
export function useMeetingPlayer(meetings: readonly MeetingTranscript[], source: RecordingSource | undefined, reloadKey: string): MeetingPlayer {
  const audio = useRef<HTMLAudioElement>(null)
  const [recordings, setRecordings] = useState<readonly MeetingRecordingInfo[]>([])
  const [chosen, setChosen] = useState<string | undefined>(undefined)
  const [activeKey, setActiveKey] = useState<string | undefined>(undefined)
  const [playing, setPlaying] = useState(false)
  const [oneByOne, setOneByOne] = useState(false)
  const [error, setError] = useState<string | undefined>(undefined)
  const pendingStart = useRef<number | undefined>(undefined)
  const stopAt = useRef<number | undefined>(undefined)

  useEffect(() => {
    if (source === undefined) return
    let cancelled = false
    void source.list().then(
      (list) => { if (!cancelled) setRecordings(list) },
      (failure: unknown) => { if (!cancelled) setError(failure instanceof Error ? failure.message : String(failure)) },
    )
    return () => { cancelled = true }
  }, [source, reloadKey])

  const meetingId = chosen !== undefined && recordings.some(recording => recording.meetingId === chosen) ? chosen : recordings.at(-1)?.meetingId
  const segments = meetings.find(meeting => meeting.meetingId === meetingId)?.segments
  const timeline = useMemo(() => playbackTimeline(segments ?? []), [segments])
  const src = meetingId === undefined ? undefined : source?.url(meetingId)

  const sync = useCallback(() => {
    const ms = positionOf(audio.current)
    setActiveKey(timeline[sentenceIndexAt(timeline, ms)]?.key)
    if (stopAt.current !== undefined && ms >= stopAt.current) { stopAt.current = undefined; audio.current?.pause() }
  }, [timeline])

  useEffect(() => {
    if (!playing) return
    let frame = requestAnimationFrame(function tick() { sync(); frame = requestAnimationFrame(tick) })
    return () => { cancelAnimationFrame(frame) }
  }, [playing, sync])

  const start = useCallback((element: HTMLAudioElement) => {
    void element.play().catch((failure: unknown) => { setError(failure instanceof Error ? failure.message : String(failure)) })
  }, [])

  const stopFor = useCallback((sentence: TranscriptPart | undefined) => { stopAt.current = oneByOne ? sentence?.endMs : undefined }, [oneByOne])

  const playFrom = useCallback((target: string, ms: number) => {
    const element = audio.current
    if (element === null) return
    setError(undefined)
    if (target !== meetingId) {
      const next = playbackTimeline(meetings.find(meeting => meeting.meetingId === target)?.segments ?? [])
      stopFor(next[sentenceIndexAt(next, ms)])
      pendingStart.current = ms
      setChosen(target)
      return
    }
    stopFor(timeline[sentenceIndexAt(timeline, ms)])
    if (element.readyState === 0) { pendingStart.current = ms; start(element); return }
    element.currentTime = ms / 1000
    start(element)
    sync()
  }, [meetingId, meetings, start, stopFor, sync, timeline])

  const step = useCallback((direction: 1 | -1) => {
    if (meetingId === undefined) return
    const index = sentenceIndexAt(timeline, positionOf(audio.current))
    const target = timeline[Math.max(0, index + direction)]
    if (target !== undefined) playFrom(meetingId, target.startMs)
  }, [meetingId, playFrom, timeline])

  const toggle = useCallback(() => {
    const element = audio.current
    if (element === null) return
    if (!element.paused) { element.pause(); return }
    setError(undefined)
    const ms = positionOf(element)
    const index = sentenceIndexAt(timeline, ms)
    const current = timeline[index]
    if (oneByOne && (current === undefined || ms >= current.endMs - 50)) { step(1); return }
    stopFor(current)
    start(element)
  }, [oneByOne, start, step, stopFor, timeline])

  const audioEvents = useMemo(() => ({
    onLoadedMetadata: () => {
      const element = audio.current
      const ms = pendingStart.current
      if (element === null || ms === undefined) return
      pendingStart.current = undefined
      element.currentTime = ms / 1000
      start(element)
    },
    onPlay: () => { setPlaying(true) },
    onPause: () => { setPlaying(false); sync() },
    onSeeked: sync,
    onError: () => { setPlaying(false); setError(audio.current?.error?.message || `code ${String(audio.current?.error?.code ?? 0)}`) },
  }), [start, sync])

  const choose = useCallback((target: string) => {
    pendingStart.current = undefined
    stopAt.current = undefined
    setActiveKey(undefined)
    setError(undefined)
    setChosen(target)
  }, [])

  const canPlay = useCallback((target: string) => recordings.some(recording => recording.meetingId === target), [recordings])

  return { audio, recordings, meetingId, src, activeKey, playing, oneByOne, error, setOneByOne, choose, canPlay, playFrom, step, toggle, audioEvents }
}

const pad = (value: number): string => String(value).padStart(2, '0')

function clock(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(seconds / 3600)
  const body = `${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`
  return hours > 0 ? `${String(hours)}:${body}` : body
}

function Glyph({ d }: { d: string }): ReactNode {
  return <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true"><path d={d} /></svg>
}

/**
 * The control bar and the Session's audio element; renders nothing without a saved recording.
 * @param props - player state and meeting copy.
 * @returns the bar.
 */
export function MeetingPlayerBar({ player, t }: { player: MeetingPlayer } & PropsLocale<'meeting'>): ReactNode {
  const { audio, recordings, meetingId, src } = player
  const [positionMs, setPositionMs] = useState(0)
  const [speed, setSpeed] = useState<number>(1)
  const durationMs = recordings.find(recording => recording.meetingId === meetingId)?.durationMs ?? 0
  useEffect(() => { if (audio.current !== null) audio.current.playbackRate = speed }, [audio, speed, src])
  if (src === undefined) return null
  const update = (): void => { setPositionMs((audio.current?.currentTime ?? 0) * 1000) }
  return <div className={css.player} role="group" aria-label={t('recordings')}>
    <audio
      ref={audio} src={src} preload="metadata" {...player.audioEvents}
      onTimeUpdate={() => { update(); player.audioEvents.onSeeked() }}
      onSeeked={() => { update(); player.audioEvents.onSeeked() }}
      onLoadedMetadata={() => { update(); player.audioEvents.onLoadedMetadata() }}
    />
    {recordings.length > 1 && <select className={css.playerRecording} aria-label={t('playerRecording')} title={t('playerRecording')} value={meetingId} onChange={(event) => {
      const id = event.target.value
      setPositionMs(0)
      player.choose(id)
      audio.current?.closest('[data-meeting-view]')?.querySelector(`[data-meeting-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'start' })
    }}>
      {recordings.map((recording, index) => {
        const when = new Date(recording.startedAt)
        return <option key={recording.meetingId} value={recording.meetingId}>{t('playerPart', { n: String(index + 1) })} · {t('recordingWhen', { m: String(when.getMonth() + 1), d: String(when.getDate()), HH: pad(when.getHours()), mm: pad(when.getMinutes()) })} · {clock(recording.durationMs)}</option>
      })}
    </select>}
    <button type="button" className={css.playerButton} aria-label={t('playerPrevious')} title={t('playerPrevious')} onClick={() => { player.step(-1) }}><Glyph d="M2 2h2v10H2zM12 2v10L5 7z" /></button>
    <button type="button" className={`${css.playerButton} ${css.playerPrimary}`} aria-label={t(player.playing ? 'playerPause' : 'playerPlay')} title={t(player.playing ? 'playerPause' : 'playerPlay')} onClick={player.toggle}>
      <Glyph d={player.playing ? 'M3 2h3v10H3zM8 2h3v10H8z' : 'M3 1.5v11L12 7z'} />
    </button>
    <button type="button" className={css.playerButton} aria-label={t('playerNext')} title={t('playerNext')} onClick={() => { player.step(1) }}><Glyph d="M10 2h2v10h-2zM2 2v10l7-5z" /></button>
    <input
      type="range" className={css.playerSeek} aria-label={t('playerSeek')} min={0} max={durationMs} step={1000} value={Math.min(positionMs, durationMs)}
      onChange={(event) => { if (audio.current !== null) audio.current.currentTime = Number(event.target.value) / 1000; setPositionMs(Number(event.target.value)) }}
    />
    <span className={css.playerTime}>{clock(positionMs)} / {clock(durationMs)}</span>
    <select className={css.playerSelect} aria-label={t('playerSpeed')} value={speed} onChange={(event) => { setSpeed(Number(event.target.value)) }}>
      {SPEEDS.map(value => <option key={value} value={value}>{value}×</option>)}
    </select>
    <label className={css.playerToggle} title={t('playerSentenceHint')}>
      <input type="checkbox" checked={player.oneByOne} onChange={(event) => { player.setOneByOne(event.target.checked) }} />{t('playerSentence')}
    </label>
    {player.error !== undefined && <p className={css.playerError} role="alert">{t('playerFailed', { message: player.error })}</p>}
  </div>
}
