/** The right-sidebar meeting panel: sources, provider, keys, start/stop, and live status. */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Button, Checkbox } from '@deepseek-ai/dsh-client-ui-primitives'
import type { MeetingRecordingInfo, MeetingSource, MeetingVocabularyTerm } from '@deepseek-ai/dsh-api-meeting-controller/types'
import type { MeetingView, MeetingViewState } from '@deepseek-ai/dsh-api-meeting-controller/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import { CaptureError, listInputDevices, startCapture, type AudioCapture, type CaptureBrowser, type CaptureSource, type InputDevice } from './audio-capture.ts'
import type { CredentialState, MeetingTabInjected } from './face.ts'
import type {} from './locales.ts'
import css from './meeting.module.css'

/** Sidebar tab owner props, framework hooks, and the injected meeting model. */
export type MeetingTabProps = PropsRuntime<'sidebar.right.pane.tab'> & PropsLocale<'meeting'> & InjectFace<MeetingTabInjected>

/** Which capture the "others" channel uses. */
type OthersMode = 'display' | 'device'

/** Language choices offered by the picker; an empty id means automatic detection. */
const LANGUAGES = ['en', 'zh'] as const
type MeetingLanguage = typeof LANGUAGES[number]

/** Per-viewer convenience: the language last chosen in this browser. */
const LANGUAGE_KEY = 'dsh-meeting:language'
function rememberedLanguage(): MeetingLanguage | undefined {
  try { const value = globalThis.localStorage?.getItem(LANGUAGE_KEY); return LANGUAGES.find(code => code === value) }
  catch { return undefined /* Storage can be blocked; the Host default applies. */ }
}

/** Per-viewer convenience: the re-transcription provider last chosen in this browser. */
const REFINE_PROVIDER_KEY = 'dsh-meeting:refine-provider'
function rememberedRefineProvider(): string {
  try { return globalThis.localStorage?.getItem(REFINE_PROVIDER_KEY) ?? '' }
  catch { return '' /* Storage can be blocked; the Host default applies. */ }
}

/** `startCapture` delivers fixed 100 ms frames. */
const FRAMES_PER_SECOND = 10

/** Voice-enrollment reference length: long enough to read the English and Chinese passage once. */
const ENROLL_SECONDS = 12
const ENROLL_FRAME_COUNT = ENROLL_SECONDS * FRAMES_PER_SECOND

/** Localized text for one capture failure. */
function captureMessage(t: MeetingTabProps['t'], error: unknown): string {
  if (error instanceof CaptureError) {
    if (error.code === 'permission') return t('capturePermission')
    if (error.code === 'noAudio') return t('captureNoAudio')
    return t('captureUnavailable')
  }
  return error instanceof Error ? error.message : String(error)
}

/**
 * Control one Session's meeting: choose sources and provider, store keys, start and stop.
 * @param props - tab copy, tab info, and the injected meeting model.
 * @returns the panel.
 */
export function MeetingTab({ useMeetingState, view, browser, credentials, t }: MeetingTabProps): ReactNode {
  const state = useMeetingState(value => value)
  const [micEnabled, setMicEnabled] = useState(true)
  const [micDevice, setMicDevice] = useState('')
  const [othersEnabled, setOthersEnabled] = useState(() => {
    try { const media = browser(); return media.nativeAudio !== undefined || typeof media.mediaDevices.getDisplayMedia === 'function' }
    catch { return false }
  })
  const [othersMode, setOthersMode] = useState<OthersMode>('display')
  const [othersDevice, setOthersDevice] = useState('')
  const [voiceEnrolled, setVoiceEnrolled] = useState<boolean | undefined>(undefined)
  const [provider, setProvider] = useState('')
  const [refineProvider, setRefineProvider] = useState(rememberedRefineProvider)
  const [language, setLanguage] = useState<MeetingLanguage | undefined>(rememberedLanguage)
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
    void view.voiceEnrolled().then(value => { if (!cancelled) setVoiceEnrolled(value) }, () => {})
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
  const chosenProvider = provider !== '' ? provider : environment?.defaultProvider ?? ''
  const fileProviders = (environment?.providers ?? []).filter(item => item.fileLabel !== undefined)
  const chosenRefineProvider = fileProviders.some(item => item.id === refineProvider) ? refineProvider : environment?.refineProvider ?? ''
  const chosenLanguage: MeetingLanguage = language ?? LANGUAGES.find(code => code === environment?.defaultLanguage) ?? 'en'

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
      const running = await startCapture(media, target, (frame) => { view.send(source, frame) }, () => {
        captures.current.get(source)?.stop()
        captures.current.delete(source)
        setLevels(current => ({ ...current, [source]: 0 }))
        setCaptureError(t('captureEnded', { source: t(source) }))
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
    if (acquiring.current) return
    acquiring.current = true
    setPreparing(true)
    const attempt = generation.current
    try {
      setCaptureError(undefined)
      const sources = { mic: micEnabled, others: othersEnabled }
      // Capture first: a permission prompt the user dismisses must not leave a provider stream running.
      if (sources.mic && !await capture('mic', { kind: 'microphone', ...micDevice === '' ? {} : { deviceId: micDevice } })) return
      if (sources.others && !await capture('others', othersMode === 'display' ? { kind: 'display' } : { kind: 'device', deviceId: othersDevice })) { stopCaptures(); return }
      await view.start({ provider: chosenProvider, language: chosenLanguage, sources, ...chosenRefineProvider === '' ? {} : { refineProvider: chosenRefineProvider } })
      if (attempt !== generation.current) await view.stop()
      if (view.state.getSnapshot().phase !== 'recording') stopCaptures()
    } finally {
      acquiring.current = false
      setPreparing(false)
    }
  }, [
    capture, chosenLanguage, chosenProvider, chosenRefineProvider, micDevice, micEnabled, othersDevice, othersEnabled, othersMode,
    stopCaptures, view,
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
  const canStart = !busy && !recording && chosenProvider !== '' && (micEnabled || othersEnabled)
  const issue = state.issue
  const error = issue === undefined
    ? state.error
    : issue === 'providerFailed'
      ? t('providerFailed', { message: state.error ?? '' })
      : t(issue)
  const status = recording ? t('recording') : busy ? t(state.phase === 'starting' ? 'starting' : 'stopping') : state.phase === 'stopped' ? t('stopped') : t('idle')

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
      <Checkbox disabled={recording} checked={micEnabled} onChange={setMicEnabled} label={t('roomMic')} />
      {micEnabled && <select className={css.select} aria-label={t('micDevice')} value={micDevice} onChange={(event) => {
        const deviceId = event.target.value
        changeSource('mic', { kind: 'microphone', ...deviceId === '' ? {} : { deviceId } }, () => { setMicDevice(deviceId) })
      }}>
        <option value="">{t('micDefault')}</option>
        {devices.map(device => <option key={device.deviceId} value={device.deviceId}>{device.label}</option>)}
      </select>}
      <Checkbox disabled={recording} checked={othersEnabled} onChange={setOthersEnabled} label={t('others')} />
      {othersEnabled && <select className={css.select} aria-label={t('others')} value={othersMode} onChange={(event) => {
        const mode = event.target.value as OthersMode
        changeSource('others', mode === 'display' ? { kind: 'display' } : { kind: 'device', deviceId: othersDevice }, () => { setOthersMode(mode) })
      }}>
        <option value="display">{t('othersDisplay')}</option>
        <option value="device">{t('othersDevice')}</option>
      </select>}
      {othersEnabled && othersMode === 'device' && <select className={css.select} aria-label={t('othersDevice')} value={othersDevice} onChange={(event) => {
        const deviceId = event.target.value
        changeSource('others', { kind: 'device', deviceId }, () => { setOthersDevice(deviceId) })
      }}>
        <option value="">{t('micDefault')}</option>
        {devices.map(device => <option key={device.deviceId} value={device.deviceId}>{device.label}</option>)}
      </select>}
      <p className={css.muted} role="status">{t(environment?.voiceprintProviderId !== undefined && voiceEnrolled ? 'voiceMatchMode' : 'allAsOther')}</p>
      <p className={css.muted}>{voiceEnrolled === undefined ? t('voiceChecking') : voiceEnrolled ? t(environment?.voiceprintProviderId !== undefined ? 'voiceStored' : 'voiceStoredInactive') : t('notEnrolled')}</p>
    </fieldset>

    {environment?.voiceprintProviderId !== undefined && !recording
      && <VoiceEnrollSection view={view} browser={browser} providerId={environment.voiceprintProviderId} onEnrolled={() => setVoiceEnrolled(true)} t={t} />}

    <fieldset className={css.group} disabled={busy || recording}>
      <legend className={css.legend}>{t('provider')}</legend>
      <select className={css.select} aria-label={t('provider')} value={chosenProvider} onChange={(event) => { setProvider(event.target.value) }}>
        {(environment?.providers ?? []).map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select>
    </fieldset>

    {fileProviders.length > 0 && <fieldset className={css.group} disabled={busy || recording}>
      <legend className={css.legend}>{t('refineProvider')}</legend>
      <select className={css.select} aria-label={t('refineProvider')} value={chosenRefineProvider} onChange={(event) => {
        const id = event.target.value
        setRefineProvider(id)
        try { globalThis.localStorage?.setItem(REFINE_PROVIDER_KEY, id) }
        catch { /* Storage can be blocked; the choice still applies to this page. */ }
      }}>
        {fileProviders.map(item => <option key={item.id} value={item.id}>{item.fileLabel}</option>)}
      </select>
    </fieldset>}

    <fieldset className={css.group} disabled={busy || recording}>
      <legend className={css.legend}>{t('language')}</legend>
      <div className={css.actions} role="radiogroup" aria-label={t('language')}>
        {LANGUAGES.map(code => <Button key={code} variant={chosenLanguage === code ? 'primary' : 'outline'} role="radio" aria-checked={chosenLanguage === code} onClick={() => {
          setLanguage(code)
          try { globalThis.localStorage?.setItem(LANGUAGE_KEY, code) }
          catch { /* Storage can be blocked; the choice still applies to this page. */ }
        }}>{code === 'en' ? t('language_en') : t('language_zh')}</Button>)}
      </div>
    </fieldset>

    <div className={css.actions}>
      {recording
        ? <Button variant="primary" onClick={() => { void stop() }}>{t('stop')}</Button>
        : <Button variant="primary" disabled={!canStart} onClick={() => { void start() }}>{busy ? t(state.phase === 'starting' ? 'starting' : 'stopping') : t('start')}</Button>}
      {state.phase === 'stopped' && state.info !== undefined && <Button variant="outline" onClick={() => { void view.refine(undefined, chosenRefineProvider === '' ? undefined : chosenRefineProvider) }}>{t('refineButton')}</Button>}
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

    <KeySection providers={environment?.providers ?? []} credentials={credentials} t={t} />
    <VocabularySection view={view} phase={state.phase} t={t} />
    <RecordingsSection view={view} phase={state.phase} t={t} />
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

/**
 * Save one recording through a same-origin link, checking it first so a missing file reports an error instead of opening an error page.
 * @param url - the recording's download URL.
 * @returns an error message, or `undefined` once the browser was handed the download.
 */
async function saveRecording(url: string): Promise<string | undefined> {
  const head = await fetch(url, { method: 'HEAD' })
  if (!head.ok) return `HTTP ${String(head.status)}`
  const link = document.createElement('a')
  link.href = url
  link.download = ''
  link.click()
  return undefined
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
          void saveRecording(view.recordingUrl(recording.meetingId)).then(
            (failure) => { if (failure !== undefined) setNotice(t('recordingFailed', { message: failure })) },
            (error: unknown) => { setNotice(t('recordingFailed', { message: error instanceof Error ? error.message : String(error) })) },
          )
        }}>{t('recordingDownload')}</Button>
      </div>
    })}
    {notice !== undefined && <p className={css.muted} role="alert">{notice}</p>}
  </details>
}

/** The meeting vocabulary: confirm learned names, add your own, and remove wrong ones. */
function VocabularySection({ view, phase, t }: {
  view: Pick<MeetingView, 'vocabulary' | 'saveVocabularyTerm' | 'deleteVocabularyTerm'>
  phase: MeetingViewState['phase']
  t: MeetingTabProps['t']
}): ReactNode {
  const [terms, setTerms] = useState<readonly MeetingVocabularyTerm[] | undefined>(undefined)
  const [term, setTerm] = useState('')
  const [heardAs, setHeardAs] = useState('')
  const [notice, setNotice] = useState<string | undefined>(undefined)
  const refresh = useCallback(async () => {
    try { setTerms(await view.vocabulary()) }
    catch (error) { setNotice(t('vocabularyFailed', { message: error instanceof Error ? error.message : String(error) })) }
  }, [t, view])
  useEffect(() => { void refresh() }, [phase, refresh])
  const act = (work: Promise<void>): void => {
    setNotice(undefined)
    void work.then(refresh, (error: unknown) => { setNotice(t('vocabularyFailed', { message: error instanceof Error ? error.message : String(error) })) })
  }
  const confirmed = terms?.filter(item => item.status === 'confirmed').length ?? 0
  return <details className={css.keys}>
    <summary className={css.legend}>{t('vocabulary', { count: String(confirmed) })}</summary>
    <p className={css.muted}>{t('vocabularyHint')}</p>
    <div className={css.keyRow}>
      <input className={css.input} aria-label={t('vocabularyTerm')} placeholder={t('vocabularyTerm')} value={term} onChange={(event) => { setTerm(event.target.value) }} />
      <input className={css.input} aria-label={t('vocabularyHeardAs')} placeholder={t('vocabularyHeardAs')} value={heardAs} onChange={(event) => { setHeardAs(event.target.value) }} />
      <Button variant="outline" size="sm" disabled={term.trim() === ''} onClick={() => {
        act(view.saveVocabularyTerm({ term: term.trim(), heardAs: heardAs.split(/[,，]/u).map(alias => alias.trim()).filter(alias => alias !== ''), status: 'confirmed' })
          .then(() => { setTerm(''); setHeardAs('') }))
      }}>{t('vocabularyAdd')}</Button>
    </div>
    {terms?.length === 0 && <p className={css.muted}>{t('vocabularyEmpty')}</p>}
    {terms?.map(item => <div key={item.term} className={css.keyRow}>
      <span className={css.channelName}>{item.term}</span>
      <span className={item.status === 'confirmed' ? css.ok : css.muted}>{t(item.status === 'confirmed' ? 'vocabularyConfirmed' : 'vocabularyCandidate')}</span>
      {item.heardAs.length > 0 && <span className={css.muted}>{t('vocabularyWas', { list: item.heardAs.join(', ') })}</span>}
      {item.status === 'candidate' && <Button variant="outline" size="sm" onClick={() => {
        act(view.saveVocabularyTerm({ term: item.term, heardAs: item.heardAs, status: 'confirmed' }))
      }}>{t('vocabularyConfirm')}</Button>}
      <Button variant="outline" size="sm" onClick={() => { act(view.deleteVocabularyTerm(item.term)) }}>{t('vocabularyDelete')}</Button>
    </div>)}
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
function VoiceEnrollSection({ view, browser, providerId, onEnrolled, t }: {
  view: Pick<MeetingView, 'enrollVoice' | 'voiceEnrolled'>
  browser: () => CaptureBrowser
  providerId: string
  onEnrolled: () => void
  t: MeetingTabProps['t']
}): ReactNode {
  const [enrolled, setEnrolled] = useState<boolean | undefined>(undefined)
  const [phase, setPhase] = useState<'idle' | 'recording' | 'saving'>('idle')
  const [elapsed, setElapsed] = useState(0)
  const [notice, setNotice] = useState<string | undefined>(undefined)

  useEffect(() => {
    let cancelled = false
    void view.voiceEnrolled().then((value) => { if (!cancelled) setEnrolled(value) }, () => {})
    return () => { cancelled = true }
  }, [view])

  const record = useCallback(async () => {
    setNotice(undefined)
    let media: CaptureBrowser
    try { media = browser() } catch (error) { setNotice(t('enrollFailed', { message: captureMessage(t, error) })); return }
    setPhase('recording')
    setElapsed(0)
    const chunks: ArrayBuffer[] = []
    let resolveDone: () => void
    const done = new Promise<void>((resolve) => { resolveDone = resolve })
    let running: AudioCapture
    try {
      running = await startCapture(media, { kind: 'microphone' }, (frame) => {
        chunks.push(frame)
        if (chunks.length % FRAMES_PER_SECOND === 0) setElapsed(chunks.length / FRAMES_PER_SECOND)
        if (chunks.length >= ENROLL_FRAME_COUNT) resolveDone()
      }, () => { resolveDone() })
    } catch (error) {
      setPhase('idle')
      setNotice(t('enrollFailed', { message: captureMessage(t, error) }))
      return
    }
    await done
    running.stop()
    if (chunks.length < ENROLL_FRAME_COUNT) {
      setPhase('idle')
      setNotice(t('captureEnded', { source: t('mic') }))
      return
    }
    setPhase('saving')
    try {
      await view.enrollVoice(providerId, pcm16ToBase64(chunks))
      setEnrolled(true)
      onEnrolled()
      setNotice(t('enrollDone'))
    } catch (error) {
      setNotice(t('enrollFailed', { message: captureMessage(t, error) }))
    } finally {
      setPhase('idle')
    }
  }, [browser, providerId, onEnrolled, t, view])

  return <details className={css.keys} open>
    <summary className={css.legend}>{t('enrollTitle')}</summary>
    <p className={css.muted}>{t('headphonesHint')}</p>
    {enrolled !== undefined && <p className={enrolled ? css.ok : css.muted}>{enrolled ? t('enrolled') : t('notEnrolled')}</p>}
    <p className={css.muted}>{t('enrollPrompt')}</p>
    <blockquote className={css.enrollScript}>{t('enrollScript')}</blockquote>
    <Button variant="outline" size="sm" disabled={phase !== 'idle'} onClick={() => { void record() }}>
      {phase === 'recording'
        ? t('enrollRecording', { seconds: String(elapsed), total: String(ENROLL_SECONDS) })
        : phase === 'saving' ? t('enrollSaving') : enrolled === true ? t('enrollAgain') : t('enrollButton')}
    </Button>
    {notice !== undefined && <p className={css.muted} role="status">{notice}</p>}
  </details>
}

function uplinkKey(phase: MeetingViewState['uplinks'][MeetingSource]): 'uplinkConnecting' | 'uplinkOpen' | 'uplinkClosed' {
  if (phase === 'open') return 'uplinkOpen'
  if (phase === 'closed') return 'uplinkClosed'
  return 'uplinkConnecting'
}

/** Per-provider key status and a one-way field to store a key through the credentials domain. */
function KeySection({ providers, credentials, t }: {
  providers: readonly { readonly id: string; readonly label: string; readonly credentialRef: string }[]
  credentials: MeetingTabInjected['credentials']
  t: MeetingTabProps['t']
}): ReactNode {
  const [states, setStates] = useState<Record<string, CredentialState | undefined>>({})
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<string | undefined>(undefined)
  const refs = useMemo(() => providers.map(item => item.credentialRef), [providers])
  const refresh = useCallback(async () => {
    const entries = await Promise.all(refs.map(async ref => [ref, await credentials.describe(ref)] as const))
    setStates(Object.fromEntries(entries))
  }, [credentials, refs])
  useEffect(() => { void refresh() }, [refresh])
  if (providers.length === 0) return null
  return <details className={css.keys}>
    <summary className={css.legend}>{t('keys')}</summary>
    {providers.map((item) => {
      const current = states[item.credentialRef]
      const draft = drafts[item.credentialRef] ?? ''
      return <div key={item.id} className={css.keyRow}>
        <span className={css.channelName}>{item.label}</span>
        <span className={current?.configured === true ? css.ok : css.muted}>{current?.configured === true ? t('keyConfigured') : t('keyMissing')}</span>
        <input className={css.input} type="password" autoComplete="off" placeholder={t('keyPlaceholder', { ref: item.credentialRef })} value={draft}
          disabled={current?.writable === false}
          onChange={(event) => { setDrafts(all => ({ ...all, [item.credentialRef]: event.target.value })) }} />
        <Button variant="outline" size="sm" disabled={draft.trim() === '' || current?.writable === false} onClick={() => {
          void credentials.store(item.credentialRef, draft.trim()).then(async (failure) => {
            setNotice(failure === undefined ? t('keySaved') : t('keyFailed', { message: failure }))
            if (failure === undefined) setDrafts(all => ({ ...all, [item.credentialRef]: '' }))
            await refresh()
          })
        }}>{t('keySave')}</Button>
      </div>
    })}
    {notice !== undefined && <p className={css.muted} role="status">{notice}</p>}
  </details>
}
