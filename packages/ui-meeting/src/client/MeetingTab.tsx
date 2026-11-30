/** The right-sidebar meeting panel: sources, provider, keys, start/stop, and live status. */
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { Button, Checkbox } from '@deepseek-ai/dsh-client-ui-primitives'
import type { MeetingRecordingInfo, MeetingSource, VoiceprintLanguage, VoiceprintStatus } from '@deepseek-ai/dsh-api-meeting-controller/types'
import type { MeetingView, MeetingViewState } from '@deepseek-ai/dsh-api-meeting-controller/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import { CaptureError, listInputDevices, startCapture, type AudioCapture, type CaptureBrowser, type CaptureSource, type InputDevice } from './audio-capture.ts'
import type { MeetingTabInjected } from './face.ts'
import type {} from './locales.ts'
import { saveRecording } from './meeting-download.ts'
import { SpeechServicePickers } from './SpeechSetup.tsx'
import { MeetingLanguages, rememberedLanguage, rememberLanguage } from './MeetingLanguages.tsx'
import { BASIC_SPEECH_LANGUAGES, chooseSpeechLanguage } from '../../../asr/asr/src/languages.ts'
import css from './meeting.module.css'

/** Sidebar tab owner props, framework hooks, and the injected meeting model. */
export type MeetingTabProps = PropsRuntime<'sidebar.right.pane.tab'> & PropsLocale<'meeting'> & InjectFace<MeetingTabInjected>

/** Which capture the "others" channel uses. */
type OthersMode = 'display' | 'device'

/** `startCapture` delivers fixed 100 ms frames. */
const FRAMES_PER_SECOND = 10

/** Length of one language's reference clip. */
const ENROLL_SECONDS = 12
const ENROLL_FRAME_COUNT = ENROLL_SECONDS * FRAMES_PER_SECOND

/** Localized text for one capture failure. */
function captureMessage(t: MeetingTabProps['t'], error: unknown): string {
  if (error instanceof CaptureError) {
    switch (error.code) {
      case 'permission': return t('capturePermission')
      case 'noAudio': return t('captureNoAudio')
      case 'unavailable': return t('captureUnavailable')
      case 'desktop-audio-unavailable': return t('captureDesktopUnavailable')
      case 'system-audio-permission': return t('captureSystemAudioPermission')
      case 'screen-recording-permission': return t('captureScreenPermission')
      case 'microphone-permission': return t('captureMicrophonePermission')
    }
  }
  return error instanceof Error ? error.message : String(error)
}

function sharedAudioChoice(browser: () => CaptureBrowser): 'othersSystem' | 'othersDisplay' | undefined {
  try {
    const media = browser()
    if (media.nativeAudio !== undefined || media.nativeAudioMissing) return 'othersSystem'
    if (typeof media.mediaDevices.getDisplayMedia === 'function') return 'othersDisplay'
  } catch { /* The user can still select an input device if one becomes available. */ }
  return undefined
}

function AudioSourceHelp({ label, text, children }: { label: string; text: string; children: ReactNode }) {
  const id = useId()
  const [dismissed, setDismissed] = useState(false)
  return <div className={css.sourceLabel}>
    {children}<button type="button" className={css.sourceHelp}
      aria-label={label} aria-describedby={id}
      onMouseLeave={() => setDismissed(false)} onBlur={() => setDismissed(false)}
      onKeyDown={event => { if (event.key === 'Escape') setDismissed(true) }}>?</button>
    <span className={css.sourceExplanation} role="tooltip" id={id} hidden={dismissed}>{text}</span>
  </div>
}

/**
 * Control one Session's meeting: choose sources and provider, store keys, start and stop.
 * @param props - tab copy, tab info, and the injected meeting model.
 * @returns the panel.
 */
export function MeetingTab({ useMeetingState, view, browser, speechServices, openSpeechSetup, t }: MeetingTabProps): ReactNode {
  const state = useMeetingState(value => value)
  const sharedAudio = sharedAudioChoice(browser)
  const [micEnabled, setMicEnabled] = useState(true)
  const [micDevice, setMicDevice] = useState('')
  const [othersEnabled, setOthersEnabled] = useState(sharedAudio !== undefined)
  const [othersMode, setOthersMode] = useState<OthersMode>('display')
  const [othersDevice, setOthersDevice] = useState('')
  const [voiceprints, setVoiceprints] = useState<VoiceprintStatus>()
  const [voiceBusy, setVoiceBusy] = useState(false)
  const [language, setLanguage] = useState(rememberedLanguage)
  const [devices, setDevices] = useState<readonly InputDevice[]>([])
  const [captureError, setCaptureError] = useState<string | undefined>(undefined)
  const captures = useRef(new Map<MeetingSource, AudioCapture>())
  const generation = useRef(0)
  const acquiring = useRef(false)
  const [preparing, setPreparing] = useState(false)
  const [levels, setLevels] = useState<Partial<Record<MeetingSource, number>>>({})

  useEffect(() => view.mount(), [view])
  useEffect(() => { void view.loadEnvironment() }, [view])
  useEffect(() => {
    let cancelled = false
    void view.voiceprintStatus().then(status => {
      if (cancelled) return
      setVoiceprints(previous => ({
        legacy: status.legacy, zh: status.zh || previous?.zh === true, en: status.en || previous?.en === true,
      }))
    }, () => {})
    return () => { cancelled = true }
  }, [view])
  useEffect(() => {
    let media: CaptureBrowser
    try { media = browser() } catch { return }
    let cancelled = false
    void listInputDevices(media).then((found) => { if (!cancelled) setDevices(found) }, () => {})
    return () => { cancelled = true }
  }, [browser])

  const environment = state.environment
  const chosenProvider = speechServices.recognitionId
  const chosenRefineProvider = speechServices.refineId
  const provider = speechServices.providers.find(item => item.id === chosenProvider)
  const supportedLanguages = chosenProvider ? provider?.languages ?? BASIC_SPEECH_LANGUAGES : []
  const chosenLanguage = chooseSpeechLanguage(supportedLanguages, language, environment?.defaultLanguage ?? 'en')
  const refineProvider = speechServices.providers.find(item => item.id === chosenRefineProvider)
  const refineSupportsLanguage = chosenLanguage === undefined || (refineProvider?.fileLanguages ?? BASIC_SPEECH_LANGUAGES).includes(chosenLanguage)
  const startRefineProvider = refineSupportsLanguage && chosenRefineProvider ? chosenRefineProvider : null

  const stopCaptures = useCallback(() => {
    generation.current += 1
    for (const capture of captures.current.values()) capture.stop()
    captures.current.clear()
    setLevels({})
  }, [])

  useEffect(() => {
    if (state.phase === 'stopped' || state.phase === 'failed' || state.phase === 'stopping') stopCaptures()
  }, [state.phase, stopCaptures])
  useEffect(() => () => { stopCaptures() }, [stopCaptures])

  const capture = useCallback(async (source: MeetingSource, target: CaptureSource): Promise<boolean> => {
    const attempt = generation.current
    let media: CaptureBrowser
    try { media = browser() } catch (error) { setCaptureError(t('captureFailed', { source: t(source), message: captureMessage(t, error) })); return false }
    try {
      const running = await startCapture(media, target, (frame) => { view.send(source, frame) }, (error) => {
        captures.current.get(source)?.stop()
        captures.current.delete(source)
        setLevels(current => ({ ...current, [source]: 0 }))
        setCaptureError(error === undefined
          ? t('captureEnded', { source: t(source) })
          : t('captureFailed', { source: t(source), message: captureMessage(t, error) }))
      })
      if (attempt !== generation.current) { running.stop(); return false }
      captures.current.get(source)?.stop()
      const unsubscribe = running.level.subscribe(() => { setLevels(current => ({ ...current, [source]: running.level.getSnapshot() })) })
      captures.current.set(source, { level: running.level, stop: () => { unsubscribe(); running.stop() } })
      void listInputDevices(media).then((found) => { if (attempt === generation.current) setDevices(found) }, () => {})
      return true
    } catch (error) {
      setCaptureError(t('captureFailed', { source: t(source), message: captureMessage(t, error) }))
      return false
    }
  }, [browser, t, view])

  const start = useCallback(async () => {
    if (acquiring.current || voiceBusy || chosenProvider === '' || chosenLanguage === undefined) return
    acquiring.current = true
    setPreparing(true)
    const attempt = generation.current
    try {
      setCaptureError(undefined)
      const sources = { mic: micEnabled, others: othersEnabled }
      // Capture first: a permission prompt the user dismisses must not leave a provider stream running.
      if (sources.mic && !await capture('mic', { kind: 'microphone', ...micDevice === '' ? {} : { deviceId: micDevice } })) return
      if (sources.others && !await capture('others', othersMode === 'display' ? { kind: 'display' } : { kind: 'device', deviceId: othersDevice })) { stopCaptures(); return }
      await view.start({ provider: chosenProvider, language: chosenLanguage, sources, refineProvider: startRefineProvider })
      if (attempt !== generation.current) await view.stop()
      if (view.state.getSnapshot().phase !== 'recording') stopCaptures()
    } finally {
      acquiring.current = false
      setPreparing(false)
    }
  }, [
    capture, chosenLanguage, chosenProvider, startRefineProvider, micDevice, micEnabled, othersDevice, othersEnabled, othersMode,
    stopCaptures, view, voiceBusy,
  ])

  const stop = useCallback(async () => {
    stopCaptures()
    await view.stop()
  }, [stopCaptures, view])

  const changeSource = (source: MeetingSource, target: CaptureSource, accept: () => void): void => {
    if (state.phase !== 'recording') { accept(); return }
    if (acquiring.current) return
    acquiring.current = true
    setPreparing(true)
    setCaptureError(undefined)
    void capture(source, target).then((success) => { if (success) accept() }).finally(() => {
      acquiring.current = false
      setPreparing(false)
    })
  }

  const busy = preparing || state.phase === 'starting' || state.phase === 'stopping'
  const recording = state.phase === 'recording'
  const canStart = !busy && !voiceBusy && !recording && chosenProvider !== '' && chosenLanguage !== undefined && (micEnabled || othersEnabled)
  const issue = state.issue
  const error = issue === undefined
    ? state.error
    : issue === 'providerFailed'
      ? t('providerFailed', { message: state.error ?? '' })
      : t(issue)
  const busyStatus = t(state.phase === 'starting' ? 'starting' : state.phase === 'stopping' ? 'stopping' : 'capturePreparing')
  const status = recording ? t('recording') : busy ? busyStatus : state.phase === 'stopped' ? t('stopped') : t('idle')

  return <section className={css.panel} data-meeting-tab>
    <div className={css.status} role="status">
      <span className={recording ? css.recordingDot : css.idleDot} aria-hidden="true" />
      <span>{status}</span>
      {state.info !== undefined && <span className={css.muted}>{t('segments', { count: String(state.info.segments) })}</span>}
      {!state.connected && state.phase !== 'idle' && <Button variant="outline" size="sm" onClick={() => { view.reconnect() }}>{t('reconnect')}</Button>}
    </div>
    {(error !== undefined || captureError !== undefined) && <p className={css.error} role="alert">{captureError ?? error}</p>}
    {!recording && <p className={css.muted}>{t('hint')}</p>}

    <fieldset className={css.group} disabled={busy}>
      <legend className={css.legend}>{t('sources')}</legend>
      <AudioSourceHelp label={t('audioSourceHelp', { source: t('roomMic') })} text={t('microphoneHelp')}>
        <Checkbox disabled={recording} checked={micEnabled} onChange={setMicEnabled} label={t('roomMic')} />
      </AudioSourceHelp>
      {micEnabled && <select className={css.select} aria-label={t('micDevice')} value={micDevice} onChange={(event) => {
        const deviceId = event.target.value
        changeSource('mic', { kind: 'microphone', ...deviceId === '' ? {} : { deviceId } }, () => { setMicDevice(deviceId) })
      }}>
        <option value="">{t('micDefault')}</option>
        {devices.map(device => <option key={device.deviceId} value={device.deviceId}>{device.label}</option>)}
      </select>}
      <AudioSourceHelp label={t('audioSourceHelp', { source: t('others') })} text={t('systemAudioHelp')}>
        <Checkbox disabled={recording} checked={othersEnabled} onChange={setOthersEnabled} label={t('others')} />
      </AudioSourceHelp>
      {othersEnabled && <select className={css.select} aria-label={t('others')} value={othersMode} onChange={(event) => {
        const mode = event.target.value as OthersMode
        changeSource('others', mode === 'display' ? { kind: 'display' } : { kind: 'device', deviceId: othersDevice }, () => { setOthersMode(mode) })
      }}>
        <option value="display">{t(sharedAudio ?? 'othersDisplay')}</option>
        <option value="device">{t('othersDevice')}</option>
      </select>}
      {othersEnabled && othersMode === 'device' && <select className={css.select} aria-label={t('othersDevice')} value={othersDevice} onChange={(event) => {
        const deviceId = event.target.value
        changeSource('others', { kind: 'device', deviceId }, () => { setOthersDevice(deviceId) })
      }}>
        <option value="">{t('micDefault')}</option>
        {devices.map(device => <option key={device.deviceId} value={device.deviceId}>{device.label}</option>)}
      </select>}
      <p className={css.muted} role="status">{t(environment?.voiceprintProviderId !== undefined &&
        (voiceprints?.legacy || voiceprints?.zh || voiceprints?.en) ? 'voiceMatchMode' : 'allAsOther')}</p>
    </fieldset>

    <SpeechServicePickers services={speechServices} openSetup={openSpeechSetup} disabled={busy || recording} t={t} />
    {speechServices.failed && <p role="alert">{t('speechLookupFailed')}</p>}

    <MeetingLanguages supported={supportedLanguages} selected={chosenLanguage}
      disabled={busy || recording} configured={chosenProvider !== ''}
      choose={code => { setLanguage(code); rememberLanguage(code) }} t={t} />
    {chosenRefineProvider !== '' && !refineSupportsLanguage && <small className={css.muted}>{t('languageRefineUnavailable')}</small>}

    <div className={css.actions}>
      {recording
        ? <Button variant="primary" onClick={() => { void stop() }}>{t('stop')}</Button>
        : <Button variant="primary" disabled={!canStart} onClick={() => { void start() }}>{busy ? busyStatus : t('start')}</Button>}
      {state.phase === 'stopped' && state.info !== undefined && <Button variant="outline" onClick={() => {
        if (chosenRefineProvider === '') openSpeechSetup('refine')
        else void view.refine(undefined, chosenRefineProvider)
      }}>{t('refineButton')}</Button>}
    </div>
    {state.phase === 'stopped' && state.info !== undefined && <p className={css.muted}>{t('refineHint')}</p>}

    {recording && <div className={css.live}>
      {(['mic', 'others'] as const).filter(source => state.info?.sources[source]).map(source => <div key={source} className={css.channel}>
        <span className={css.channelName}>{t(source)}</span>
        <span className={css.muted}>{t('uplink')}: {t(uplinkKey(state.uplinks[source]))}</span>
        <meter className={css.meter} min={0} max={1} value={levels[source] ?? 0} aria-label={t('level')} />
      </div>)}
      {state.partials.map(partial => <p key={partial.source} className={css.partialLine}><span className={css.speaker}>{partial.speaker === 'me' ? t('me') : partial.speaker.replace(/^S(\d+)$/, 'Speaker $1')}</span> {partial.text}</p>)}
      <p className={css.muted}>{t('hint')}</p>
    </div>}

    <Button variant="outline" size="sm" disabled={busy || recording} onClick={() => openSpeechSetup()}>{t('speechManageKeys')}</Button>
    <RecordingsSection view={view} phase={state.phase} t={t} />
    <VoiceEnrollSection view={view} browser={browser}
      providerId={environment?.voiceprintProviderId} micDevice={micDevice} status={voiceprints} defaultLanguage={chosenLanguage === 'zh' ? 'zh' : 'en'}
      disabled={busy || recording}
      onEnrolled={sample => setVoiceprints(previous => ({ ...previous ?? { legacy: false, zh: false, en: false }, [sample]: true }))}
      onBusy={setVoiceBusy} t={t} />
  </section>
}

const pad2 = (value: number): string => String(value).padStart(2, '0')

/** `m:ss`, or `h:mm:ss` from an hour up. */
function formatDuration(ms: number): string {
  const total = Math.round(ms / 1000)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = pad2(total % 60)
  return hours > 0 ? `${String(hours)}:${pad2(minutes)}:${seconds}` : `${String(minutes)}:${seconds}`
}

/** This Session's saved recordings, each downloadable as one WAV; reloads whenever a meeting stops. */
function RecordingsSection({ view, phase, t }: {
  view: Pick<MeetingView, 'recordings' | 'recordingUrl'>
  phase: MeetingViewState['phase']
  t: MeetingTabProps['t']
}): ReactNode {
  const [recordings, setRecordings] = useState<readonly MeetingRecordingInfo[] | undefined>(undefined)
  const [notice, setNotice] = useState<string | undefined>(undefined)
  const reload = phase === 'stopped' || phase === 'idle' || phase === 'failed'
  useEffect(() => {
    if (!reload) return undefined
    let cancelled = false
    void view.recordings().then((list) => { if (!cancelled) setRecordings(list) }, () => {})
    return () => { cancelled = true }
  }, [reload, view])
  if (recordings === undefined) return null
  return <details className={css.keys} open={recordings.length > 0}>
    <summary className={css.legend}>{t('recordings')}</summary>
    {recordings.length === 0 && <p className={css.muted}>{t('recordingsEmpty')}</p>}
    {recordings.map((recording) => {
      const when = new Date(recording.startedAt)
      return <div key={recording.meetingId} className={css.keyRow}>
        <span className={css.channelName}>
          {t('recordingWhen', { m: String(when.getMonth() + 1), d: String(when.getDate()), HH: pad2(when.getHours()), mm: pad2(when.getMinutes()) })}
          {' · '}{formatDuration(recording.durationMs)}{' · '}{(recording.bytes / 1_000_000).toFixed(1)} MB
        </span>
        <Button variant="outline" size="sm" onClick={() => {
          setNotice(undefined)
          void saveRecording(view.recordingUrl(recording.meetingId)).catch((error: unknown) => {
            setNotice(t('recordingFailed', { message: error instanceof Error ? error.message : String(error) }))
          })
        }}>{t('recordingDownload')}</Button>
      </div>
    })}
    {notice !== undefined && <p className={css.muted} role="alert">{notice}</p>}
  </details>
}

/** Concatenate captured PCM16 frames and base64-encode them for `enrollVoice`. */
function pcm16ToBase64(frames: readonly ArrayBuffer[]): string {
  const total = frames.reduce((sum, frame) => sum + frame.byteLength, 0)
  const bytes = new Uint8Array(total)
  let offset = 0
  for (const frame of frames) { bytes.set(new Uint8Array(frame), offset); offset += frame.byteLength }
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

/** Record a short reference clip of the harness user's voice and enroll it for mic-channel verification. */
function VoiceEnrollSection({ view, browser, providerId, micDevice, status, defaultLanguage, disabled, onEnrolled, onBusy, t }: {
  view: Pick<MeetingView, 'enrollVoice'>
  browser: () => CaptureBrowser
  providerId: string | undefined
  micDevice: string
  status: VoiceprintStatus | undefined
  defaultLanguage: VoiceprintLanguage
  disabled: boolean
  onEnrolled: (language: VoiceprintLanguage) => void
  onBusy: (busy: boolean) => void
  t: MeetingTabProps['t']
}): ReactNode {
  const [recording, setRecording] = useState(false)
  const [saving, setSaving] = useState(false)
  const [language, setLanguage] = useState<VoiceprintLanguage>()
  const [drafts, setDrafts] = useState<Partial<Record<VoiceprintLanguage, readonly ArrayBuffer[] | undefined>>>({})
  const [elapsed, setElapsed] = useState(0)
  const [notice, setNotice] = useState<{ language: VoiceprintLanguage; text: string }>()
  const active = useRef<{ stop?: () => void; finish: () => void } | undefined>(undefined)
  const voiceLanguageId = useId()
  const selected = language ?? defaultLanguage
  const draft = drafts[selected]
  const enrolled = status?.[selected] === true
  const count = Number(status?.zh === true) + Number(status?.en === true)

  useEffect(() => () => {
    const run = active.current
    active.current = undefined
    run?.stop?.()
    run?.finish()
    if (run) onBusy(false)
  }, [onBusy])

  async function record(): Promise<void> {
    if (active.current || saving || disabled || providerId === undefined) return
    setNotice(undefined)
    let media: CaptureBrowser
    try { media = browser() } catch (error) {
      setNotice({ language: selected, text: t('enrollFailed', { message: captureMessage(t, error) }) })
      return
    }
    setLanguage(selected)
    setDrafts(previous => ({ ...previous, [selected]: undefined }))
    setRecording(true)
    onBusy(true)
    setElapsed(0)
    const chunks: ArrayBuffer[] = []
    let resolve!: () => void
    const promise = new Promise<void>(finish => { resolve = finish })
    const run: NonNullable<typeof active.current> = { finish: resolve }
    active.current = run
    let captureError: unknown
    try {
      const running = await startCapture(media, { kind: 'microphone', ...micDevice === '' ? {} : { deviceId: micDevice } }, (frame) => {
        if (active.current !== run || chunks.length >= ENROLL_FRAME_COUNT) return
        chunks.push(frame)
        if (chunks.length % FRAMES_PER_SECOND === 0) setElapsed(chunks.length / FRAMES_PER_SECOND)
        if (chunks.length === ENROLL_FRAME_COUNT) resolve()
      }, (error) => { captureError = error; resolve() })
      if (active.current !== run) { running.stop(); return }
      run.stop = () => running.stop()
      await promise
      if (active.current !== run) return
      if (chunks.length === ENROLL_FRAME_COUNT) setDrafts(previous => ({ ...previous, [selected]: chunks }))
      else setNotice({ language: selected, text: captureError === undefined
        ? t('captureEnded', { source: t('mic') })
        : t('enrollFailed', { message: captureMessage(t, captureError) }) })
    } catch (error) {
      if (active.current === run) setNotice({ language: selected, text: t('enrollFailed', { message: captureMessage(t, error) }) })
    } finally {
      if (active.current === run) {
        active.current = undefined
        run.stop?.()
        setRecording(false)
        onBusy(false)
      }
    }
  }

  function cancel(): void {
    const run = active.current
    if (!run) return
    active.current = undefined
    run.stop?.()
    run.finish()
    setRecording(false)
    onBusy(false)
  }

  async function save(): Promise<void> {
    if (!draft || saving || disabled || providerId === undefined) return
    setNotice(undefined)
    setSaving(true)
    onBusy(true)
    try {
      await view.enrollVoice(providerId, pcm16ToBase64(draft), selected)
      setDrafts(previous => ({ ...previous, [selected]: undefined }))
      onEnrolled(selected)
      setNotice({ language: selected, text: t(enrolled ? 'enrollReplaced' : 'enrollDone') })
    } catch (error) {
      setNotice({ language: selected, text: t('enrollFailed', { message: captureMessage(t, error) }) })
    } finally {
      setSaving(false)
      onBusy(false)
    }
  }

  return <details className={css.keys}>
    <summary className={css.legend}>{t('myVoiceprint')}{count > 0 && <span className={css.voiceCount}>{t('voiceSampleCount', { count })}</span>}</summary>
    {status === undefined && <p className={css.muted}>{t('voiceChecking')}</p>}
    {providerId === undefined ? <p className={css.muted}>{t('enrollUnavailable')}</p> : <>
      <div className={css.voicePanel}>
        <p className={css.voiceHint}>{t('voiceSampleIntro')}</p>
        <div className={css.voiceLanguages} role="group" aria-label={t('voiceSampleGroup')}>
          {(['zh', 'en'] as const).map(sample => {
            const label = t(sample === 'zh' ? 'voiceSampleZh' : 'voiceSampleEn')
            const statusId = `${voiceLanguageId}-${sample}`
            return <button key={sample} type="button" className={css.voiceLanguage} aria-label={label}
              aria-describedby={status === undefined ? undefined : statusId} aria-pressed={selected === sample}
              disabled={recording || saving} onClick={() => setLanguage(sample)}>
              <span>{label}</span>
              {status !== undefined && <small id={statusId} data-recorded={status[sample]}>
                {t(status[sample] ? 'voiceSampleReady' : 'voiceSampleMissing')}
              </small>}
            </button>
          })}
        </div>
        {status?.legacy && count < 2 && <p className={css.voiceHint}>{t('voiceLegacySample')}</p>}
        {disabled && <p className={css.voiceHint}>{t('enrollAfterMeeting')}</p>}
        {draft ? <p role="status" className={css.voiceHint}>{t(enrolled ? 'enrollReadyReplace' : 'enrollReady')}</p> : <>
          <p className={css.voiceHint}>{t('enrollPrompt', { seconds: String(ENROLL_SECONDS) })}</p>
          <blockquote className={css.enrollScript} lang={selected === 'zh' ? 'zh-CN' : 'en'}>
            {t(selected === 'zh' ? 'enrollScriptZh' : 'enrollScriptEn')}
          </blockquote>
        </>}
        {recording && <progress className={css.voiceProgress} value={elapsed} max={ENROLL_SECONDS} aria-label={t('voiceRecordingProgress')} />}
        <div className={css.actions}>
          <Button variant="outline" size="sm" disabled={disabled || recording || saving} onClick={() => { void record() }}>
            {recording ? t('enrollRecording', { seconds: String(elapsed), total: String(ENROLL_SECONDS) })
              : enrolled || draft ? t('enrollAgain') : t('enrollButton')}
          </Button>
          {recording && <Button variant="outline" size="sm" onClick={cancel}>{t('enrollCancel')}</Button>}
          {draft && <Button variant="primary" size="sm" disabled={disabled || saving} onClick={() => { void save() }}>
            {t(saving ? 'enrollSaving' : 'enrollSave')}
          </Button>}
        </div>
        {notice?.language === selected && <p className={css.voiceHint} role="status">{notice.text}</p>}
      </div>
    </>}
  </details>
}

function uplinkKey(phase: MeetingViewState['uplinks'][MeetingSource]): 'uplinkConnecting' | 'uplinkOpen' | 'uplinkClosed' {
  if (phase === 'open') return 'uplinkOpen'
  if (phase === 'closed') return 'uplinkClosed'
  return 'uplinkConnecting'
}
