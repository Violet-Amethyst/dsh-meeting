/** The meeting-owned three-column shell, mounted in DSH's frame overlay. */
import React, { useCallback, useEffect, useId, useMemo, useState, useRef, type CSSProperties } from 'react'
import { IconCompareSplitOutlineRegular, MarkdownText } from '@deepseek-ai/dsh-client-ui-primitives'
import type { ConversationViewsProps } from '@deepseek-ai/dsh-client-ui-conversation/client'
import { clampPanelWidth, CONTROLS_LIMITS, NAV_LIMITS, readPanelLayout, readSplitHeight, writePanelLayout, writeSplitHeight } from './panels.ts'
import { SplitDivider } from './SplitDivider.tsx'
import { apply as installMeetings } from '../../packages/meeting-controller/src/client/index.ts'
import { apply as installMeetingViews } from '../../packages/ui-meeting/src/client/index.ts'
import { MeetingTab } from '../../packages/ui-meeting/src/client/MeetingTab.tsx'
import { pageBrowser } from '../../packages/ui-meeting/src/client/audio-capture.ts'
import { MeetingView } from '../../packages/ui-meeting/src/client/MeetingView.tsx'
import { AssistView } from '../../packages/ui-meeting/src/client/AssistView.tsx'
import { MeetingIcon } from '../../packages/ui-meeting/src/client/MeetingIcon.tsx'
import { VocabularyView } from '../../packages/ui-meeting/src/client/VocabularyView.tsx'
import { SpeechServicePickers, SpeechSetup } from '../../packages/ui-meeting/src/client/SpeechSetup.tsx'
import { useSpeechServices, type SpeechServiceKind } from '../../packages/ui-meeting/src/client/speech-services.ts'
import './shell.module.css'
import meetingRemote from './remote-face.ts'
import { EMPTY_MEETING_SNAPSHOT } from '../../packages/ui-meeting/src/client/meeting-definitions.ts'
import type { MeetingSummary } from '../../packages/meeting-controller/src/types.ts'
import { enUsage, UsageView, useMeetingUsage, zhUsage } from './UsageView.tsx'

export const name = 'dsh-meeting-mode'
export const inject = ['slots','layout','locale','sessions','uiSession','uiConversation','uiWorkspace','remote','remote.credentials','remote.session']
const PANEL = 'meeting'
const NS = 'meeting-shell'
const MEETING_TABS = ['summary', 'chat', 'assist', 'meeting', 'trajectory'] as const
type MeetingTabId = typeof MEETING_TABS[number]
const SHELL_TABS = [...MEETING_TABS, 'vocabulary'] as const
type ShellTabId = typeof SHELL_TABS[number]
type PaneSelection = { tab: ShellTabId; lower: MeetingTabId; split: boolean }
const zh = { title:'会议模式', newMeeting:'新建会议', list:'会议工作区', return:'返回 DSH', empty:'新建一场会议，或从左侧选择已有会议。', unnamed:'未命名会议', chat:'对话', assist:'协助', meeting:'会议', trajectory:'轨迹', controls:'会议控制', loading:'正在打开会议…', retry:'重试', search:'搜索会议', hide:'收起', resizeList:'调整会议列表宽度', resizeControls:'调整会议控制宽度', remove:'删除会议', removeConfirm:'删除这场会议？转写和录音会一起移除，30 天后彻底清除。', removeAction:'删除', cancel:'取消', split:'上下分屏', closeSplit:'关闭上下分屏', lowerPane:'下屏', emptyChat:'自由与 AI 对话', emptyTrajectory:'开始对话后，模型的执行步骤会显示在这里。' }
const en = { title:'Meeting mode', newMeeting:'New meeting', list:'Meeting workspace', return:'Return to DSH', empty:'Create a meeting or choose one from the list.', unnamed:'Untitled meeting', chat:'Chat', assist:'Assist', meeting:'Meeting', trajectory:'Trajectory', controls:'Meeting controls', loading:'Opening meeting…', retry:'Retry', search:'Search meetings', hide:'Collapse', resizeList:'Resize the meeting list', resizeControls:'Resize the meeting controls', remove:'Delete meeting', removeConfirm:'Delete this meeting? Its transcript and recordings go with it and are erased after 30 days.', removeAction:'Delete', cancel:'Cancel', split:'Split top and bottom', closeSplit:'Close split view', lowerPane:'Bottom pane', emptyChat:'Chat freely with AI', emptyTrajectory:'Model steps will appear here after the conversation begins.' }
Object.assign(zh, zhUsage, {
 vocabulary: '词典',
 resizeSplit: '调整上下分屏高度',
 summary: '总结', summaryEmpty: '有转写的会议结束后，DeepSeek 会自动生成总结。',
 summaryLive: '会议结束后会生成总结。', summaryPending: 'DeepSeek 正在整理总结，请稍等…', summaryNoTranscript: '这段录音没有可总结的转写。',
 summaryGenerate: '生成总结', summaryRetry: '重试', summaryFailed: '总结生成失败', summaryInterrupted: '上次生成已中断',
 summarySource: '使用这段录音的转写生成纪要', summaryRecording: '录音时间',
})
Object.assign(en, enUsage, {
 vocabulary: 'Dictionary',
 resizeSplit: 'Resize the split panes',
 summary: 'Summary', summaryEmpty: 'DeepSeek summarizes meetings with transcripts after they end.',
 summaryLive: 'The summary will be generated after the meeting ends.', summaryPending: 'DeepSeek is preparing the summary. Please wait…', summaryNoTranscript: 'This recording has no transcript to summarize.',
 summaryGenerate: 'Generate summary', summaryRetry: 'Retry', summaryFailed: 'Summary failed', summaryInterrupted: 'The previous attempt was interrupted',
 summarySource: 'Create meeting notes from this recording’s transcript', summaryRecording: 'Recording time',
})
function meetingLabel(title) {
 return title?.replace(/^会议 \d{4}\/(\d{1,2})\/(\d{1,2}) (\d{1,2}:\d{2}):\d{2}$/, '会议 $1月$2日 $3')
}
/** A meeting the Host can delete: one running in its own directory under the meetings root. */
export function isDeletable(session) {
 return /(?:^|\/)\.dsh\/meetings\/[^/.][^/]*$/.test(session.cwd ?? '')
}
export function isMeeting(session) {
 return (session.projectionValues?.meeting?.meetingCount ?? 0) > 0 || /(?:^|\/)\.dsh\/meetings(?:\/|$)/.test(session.cwd ?? '') || (session.title ?? '').startsWith('会议') || (session.title ?? '').startsWith('Meeting ')
}
const narrowShell = () => globalThis.matchMedia?.('(max-width:900px)').matches === true
/** The installed iPad meeting app starts in its own shell; every other window starts in ordinary DSH. */
export const launchedAsMeetingApp = () => globalThis.navigator?.standalone === true || globalThis.matchMedia?.('(display-mode: standalone)').matches === true
function usePanel(name, limits) {
 const [layout,setLayout] = useState(()=>readPanelLayout(name,limits))
 const save = useCallback(next=>{setLayout(next);writePanelLayout(name,next)},[name])
 return {layout,limits,setLayout,save,style:layout.width===undefined?undefined:{'--meeting-panel-width':`${layout.width}px`}}
}
/** Drag or arrow-key separator between a panel and the transcript; `edge` names the panel's side of the shell. */
function PanelResizer({ panel, edge, label }) {
 const {layout,limits,setLayout,save} = panel
 const measure = handle => {
  const self = edge==='start' ? handle.previousElementSibling : handle.nextElementSibling
  return {self,main:handle.parentElement.querySelector('.meeting-main')}
 }
 const widthAt = (handle,clientX) => {
  const {self,main} = measure(handle)
  const rect = self.getBoundingClientRect()
  return clampPanelWidth(edge==='start' ? clientX-rect.left : rect.right-clientX,limits,rect.width,main.getBoundingClientRect().width)
 }
 return <div className="meeting-resizer" role="separator" tabIndex={0} aria-orientation="vertical" aria-label={label} aria-valuemin={limits.min} aria-valuemax={limits.max} aria-valuenow={layout.width} title={label}
  onPointerDown={event=>{event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);event.currentTarget.dataset.dragging='true'}}
  onPointerMove={event=>{if(event.currentTarget.dataset.dragging==='true')setLayout({...layout,width:widthAt(event.currentTarget,event.clientX)})}}
  onPointerUp={event=>{delete event.currentTarget.dataset.dragging;save(layout)}}
  onPointerCancel={event=>{delete event.currentTarget.dataset.dragging;save(layout)}}
  onDoubleClick={()=>save({collapsed:layout.collapsed})}
  onKeyDown={event=>{
   if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return
   event.preventDefault()
   const {self,main} = measure(event.currentTarget)
   const rect = self.getBoundingClientRect()
   const grows = (event.key==='ArrowRight')===(edge==='start')
   save({...layout,width:clampPanelWidth(rect.width+(grows?16:-16),limits,rect.width,main.getBoundingClientRect().width)})
  }}/>
}
function Shell({ usePanelInfo, useSessions, acquire, create, removeMeeting, listRemoved, leave, vocabulary, loadSpeechEnvironment, loadUsage, credentials, meetingCopy, renderSlot, SessionProvider, t }) {
 const panel = usePanelInfo(value => value)
 const catalog = useSessions(value => value)
 const [selected,setSelected] = useState(null)
 const [navOpen,setNavOpen] = useState(false)
 const navPanel = usePanel('nav',NAV_LIMITS)
 const controlsPanel = usePanel('controls',CONTROLS_LIMITS)
 const [controlsOpen,setControlsOpen] = useState(false)
 const [setup,setSetup] = useState<{kind: SpeechServiceKind; providerId?: string} | null>(null)
 const [{tab,lower,split},setPanes] = useState<PaneSelection>({tab:'meeting',lower:'chat',split:false})
 const id = useId()
 const [ready,setReady] = useState(null)
 const [error,setError] = useState('')
 const [pending,setPending] = useState(false)
 const [query,setQuery] = useState('')
 const [retry,setRetry] = useState(0)
 const [removed,setRemoved] = useState(()=>new Set())
 const [confirming,setConfirming] = useState(null)
 const [removeError,setRemoveError] = useState('')
 useEffect(()=>{
  if(panel.activePanelId !== PANEL) return
  let live = true
  listRemoved().then(ids=>{ if(live) setRemoved(new Set(ids)) },error=>{ if(live) setRemoveError(error.message ?? String(error)) })
  return ()=>{ live = false }
 },[panel.activePanelId,listRemoved])
 const active = panel.activePanelId === PANEL
 const speechServices = useSpeechServices(loadSpeechEnvironment, credentials, active)
 const openSpeechSetup = useCallback((kind: SpeechServiceKind = 'recognition', providerId?: string) => {
  setSetup({kind,...providerId === undefined ? {} : {providerId}})
 }, [])
 const shellRef = useRef(null)
 useEffect(()=>{
  if(!active || !shellRef.current) return
  const overlay=shellRef.current.closest('[data-shell-overlay]')
  if(!overlay) return
  const siblings=[...overlay.parentElement.children].filter(node=>node!==overlay)
  const prior=siblings.map(node=>node.inert)
  siblings.forEach(node=>{node.inert=true})
  return()=>siblings.forEach((node,index)=>{node.inert=prior[index]})
 },[active])
 const rows = catalog.ids.map(id => catalog.byId[id]).filter(row => row && isMeeting(row) && !removed.has(row.id)).sort((a,b)=>(b.updatedAt ?? 0)-(a.updatedAt ?? 0))
 const current = selected !== null && !removed.has(selected) ? selected : rows[0]?.id ?? null
 const usage = useMeetingUsage(loadUsage, current, active)
 const canSplit = ready !== null && (tab === 'meeting' || tab === 'assist')
 const splitVisible = canSplit && split
 useEffect(() => {
  if (!active || !current) { setReady(null); return }
  let live = true
  setReady(null); setError('')
  const reference = acquire(current)
  reference.ready.then(() => { if(live) setReady(reference) }, error => { if(live) setError(error.message ?? String(error)) })
  return () => { live = false; reference.release() }
 },[active,current,retry,acquire])
 if (!active) return null
 async function newMeeting() {
  setPending(true); setError(''); setNavOpen(false)
  try { setSelected(await create()) } catch(error) { setError(error.message ?? String(error)) } finally { setPending(false) }
 }
 async function confirmRemove(id) {
  setPending(true); setRemoveError('')
  try { await removeMeeting(id); setRemoved(prior=>new Set(prior).add(id)); setConfirming(null) }
  catch(error) { setRemoveError(error.message ?? String(error)) }
  finally { setPending(false) }
 }
 function selectTab(next: ShellTabId) {
  setPanes(current => {
   const splitTab = next === 'meeting' || next === 'assist'
   const priorSplitTab = current.tab === 'meeting' || current.tab === 'assist'
   const lower = splitTab && next === current.lower ? (current.split && priorSplitTab ? current.tab : 'chat') : current.lower
   return {...current,tab:next,lower}
  })
 }
 const selectLower = (view: MeetingTabId) => setPanes(current=>({...current,lower:view}))
 return <div ref={shellRef} data-meeting-shell="on" data-nav-open={navOpen} data-nav-collapsed={navPanel.layout.collapsed} className="meeting-shell">
  <button className="meeting-list-toggle" aria-label={t('list')} aria-expanded={narrowShell() ? navOpen : !navPanel.layout.collapsed} onClick={()=>{if(narrowShell())setNavOpen(!navOpen);else navPanel.save({...navPanel.layout,collapsed:false})}}>☰</button>
  <aside className="meeting-nav" style={navPanel.style}>
   <div data-window-drag className="meeting-brand"><MeetingIcon/>{t('title')}<button className="meeting-nav-close" onClick={()=>{if(narrowShell())setNavOpen(false);else navPanel.save({...navPanel.layout,collapsed:true})}}>{t('hide')}</button></div>
   <button className="meeting-primary" onClick={newMeeting} disabled={pending}>{t('newMeeting')}</button>
   <h2>{t('list')}</h2>
   <input aria-label={t('search')} placeholder={t('search')} value={query} onChange={event=>setQuery(event.target.value)}/>
   <div className="meeting-list">{rows.filter(row=>(row.title ?? '').toLowerCase().includes(query.toLowerCase())).map(row=><div key={row.id} className="meeting-row" data-selected={current===row.id}>
    <button className="meeting-row-open" data-selected={current===row.id} onClick={()=>{setSelected(row.id);setNavOpen(false)}}>{meetingLabel(row.title) || t('unnamed')}</button>
    {isDeletable(row) && <button className="meeting-row-remove" aria-label={t('remove')} title={t('remove')} onClick={()=>{setRemoveError('');setConfirming(row.id)}}>×</button>}
    {confirming===row.id && <div className="meeting-row-confirm" role="alertdialog" aria-label={t('remove')}><p>{t('removeConfirm')}</p>{removeError && <p role="alert">{removeError}</p>}<div><button disabled={pending} onClick={()=>setConfirming(null)}>{t('cancel')}</button><button className="meeting-row-confirm-delete" disabled={pending} onClick={()=>confirmRemove(row.id)}>{t('removeAction')}</button></div></div>}
   </div>)}</div>
   <button className="meeting-return" onClick={leave}>{t('return')}</button>
  </aside>
  <PanelResizer panel={navPanel} edge="start" label={t('resizeList')}/>
  <section className="meeting-main" aria-label={tab === 'vocabulary' ? t('title') : meetingLabel(catalog.byId[current]?.title) || t('title')}>
   <header className="meeting-toolbar" data-window-drag>
    <nav role="tablist" aria-label={t('title')}>{SHELL_TABS.map(view=><button key={view} type="button" id={`${id}-${view}-tab`} role="tab" aria-selected={tab===view} aria-controls={tab===view ? `${id}-${view}` : undefined} disabled={!ready && view!=='vocabulary'} onClick={()=>selectTab(view)}>{t(view)}</button>)}</nav>
    <button type="button" className="meeting-controls-toggle" aria-expanded={narrowShell() ? controlsOpen : !controlsPanel.layout.collapsed} onClick={()=>{if(narrowShell())setControlsOpen(!controlsOpen);else controlsPanel.save({...controlsPanel.layout,collapsed:false})}}>{t('controls')}</button>
    {canSplit && <button type="button" className="meeting-split-toggle" aria-label={t('split')} aria-pressed={splitVisible} title={t(splitVisible ? 'closeSplit' : 'split')} onClick={()=>setPanes(current=>({...current,split:!current.split}))}>
     <IconCompareSplitOutlineRegular size={18}/>
    </button>}
   </header>
   {tab === 'vocabulary' ? <div className="meeting-panes">
    <section id={`${id}-vocabulary`} role="tabpanel" aria-labelledby={`${id}-vocabulary-tab`} className="meeting-content" data-view="vocabulary">
     <VocabularyView vocabulary={vocabulary} t={meetingCopy}/>
    </section>
   </div> : ready ? <SessionProvider session={ready}>{renderSlot('meeting.shell.body', {tab,lower,splitVisible,selectLower,id,refineProvider:speechServices.refineId,openSpeechSetup,usage})}</SessionProvider>
    : <section id={`${id}-${tab}`} role="tabpanel" aria-labelledby={`${id}-${tab}-tab`} className="meeting-empty">{error ? <><p role="alert">{error}</p><button onClick={()=>setRetry(value=>value+1)}>{t('retry')}</button></> : current ? t('loading') : t('empty')}</section>}
  </section>
   <PanelResizer panel={controlsPanel} edge="end" label={t('resizeControls')}/>
   <aside className="meeting-controls" data-open={controlsOpen} data-collapsed={controlsPanel.layout.collapsed} style={controlsPanel.style}>
    <button className="meeting-controls-close" onClick={()=>{if(narrowShell())setControlsOpen(false);else controlsPanel.save({...controlsPanel.layout,collapsed:true})}}>{t('hide')}</button>
    <h2>{t('controls')}</h2>
    {ready ? <SessionProvider session={ready}>{renderSlot('meeting.shell.controls', {speechServices,openSpeechSetup})}</SessionProvider>
     : <div data-meeting-tab className="meeting-speech-empty">
      <SpeechServicePickers services={speechServices} openSetup={openSpeechSetup} t={meetingCopy}/>
      <button type="button" className="meeting-primary" onClick={()=>openSpeechSetup()}>{meetingCopy('speechManageKeys')}</button>
     </div>}
    <UsageView state={usage} t={t}/>
   </aside>
   {setup && <SpeechSetup services={speechServices} selection={setup} close={()=>setSetup(null)} t={meetingCopy}/>}
 </div>
}
function SummaryView({ useTranscript, generate, t, meetingCopy }) {
 const { meetings } = useTranscript(value => value)
 const labels = useMemo(() => ({
  code: { copyLabel: meetingCopy('assistCodeCopy'), copiedLabel: meetingCopy('assistCodeCopied') },
  footnotes: meetingCopy('assistFootnotes'),
 }), [meetingCopy])
 const [selected, setSelected] = useState(null)
 const [requested, setRequested] = useState<{ meetingId: string; previous: MeetingSummary | undefined } | null>(null)
 const [error, setError] = useState(null)
 const hasTranscript = meeting => meeting.segments.some(segment => segment.text.trim())
 const latest = meetings.at(-1)
 const meeting = meetings.find(item => item.meetingId === selected)
  ?? (latest?.stoppedAt === undefined ? latest : meetings.findLast(hasTranscript) ?? latest)
 const summary = meeting?.summary
 // The request can be acknowledged before the transcript receives its next summary state.
 const pending = requested && meetings.some(item => item.meetingId === requested.meetingId && item.summary === requested.previous)
  ? requested.meetingId : null
 const requestError = error?.meetingId === meeting?.meetingId ? error?.message : undefined
 const failure = requestError ?? (summary?.status === 'failed'
  ? (summary.interrupted ? t('summaryInterrupted') : summary.error) : undefined)
 const generating = pending === meeting?.meetingId || summary?.status === 'pending'
 const canGenerate = meeting !== undefined && hasTranscript(meeting)
 const date = meeting && new Date(meeting.startedAt)
 async function request(meetingId) {
  setRequested({ meetingId, previous: summary }); setError(null)
  try { await generate(meetingId) }
  catch (failure) {
   setRequested(null)
   setError({ meetingId, message: failure instanceof Error ? failure.message : String(failure) })
  }
 }
 return <section aria-label={t('summary')} className="meeting-summary">
  {meetings.length > 1 && <div className="meeting-summary-picker">
   <select aria-label={t('summaryRecording')} value={meeting.meetingId} onChange={event => setSelected(event.target.value)}>
    {meetings.map(item => <option key={item.meetingId} value={item.meetingId}>{new Date(item.startedAt).toLocaleString()}</option>)}
   </select>
  </div>}
  {summary?.status === 'complete' ? <article key={meeting.meetingId} className="meeting-summary-document">
   {meetings.length === 1 && <time dateTime={date.toISOString()}>{date.toLocaleString()}</time>}
   <MarkdownText text={summary.text} streaming={false} variant="compact" labels={labels}/>
  </article> : <div className="meeting-summary-placeholder">
   {!meeting ? <p>{t('summaryEmpty')}</p>
    : meeting.stoppedAt === undefined ? <p>{t('summaryLive')}</p>
    : generating ? <p role="status">{t('summaryPending')}</p>
    : <>
      {failure !== undefined
       ? <p role="alert">{t('summaryFailed')} · {failure}</p>
       : <p>{t(canGenerate ? 'summarySource' : 'summaryNoTranscript')}</p>}
      {canGenerate && <button type="button" className="meeting-primary"
       disabled={pending !== null} onClick={() => { void request(meeting.meetingId) }}>
       {t(failure === undefined ? 'summaryGenerate' : 'summaryRetry')}
      </button>}
     </>}
  </div>}
 </section>
}
function Body({ sessionId, useSessions, useTranscript, useMeetingState, useAssistant, useAssistantRecords, live, meetingCopy, renderFactorySlot, t, tab, lower, splitVisible, selectLower, id, refineProvider, openSpeechSetup, usage }) {
 const [splitHeight, setSplitHeight] = useState(readSplitHeight)
 const conversationViews = useMemo(() => {
  function Views({ renderSlot, view }: ConversationViewsProps & { view: 'chat' | 'trajectory' }) {
   const blank = useSessions(value=>value.byId[sessionId]?.blank ?? true)
   const content = renderSlot('conversation.session', {view})
   if (view === 'trajectory' && !blank) return content
   return <div className="meeting-owned-view">{content}{blank && <div className="meeting-chat-empty">{t(view === 'chat' ? 'emptyChat' : 'emptyTrajectory')}</div>}</div>
  }
  return {
   chat: (props: ConversationViewsProps) => <Views {...props} view="chat"/>,
   trajectory: (props: ConversationViewsProps) => <Views {...props} view="trajectory"/>,
  }
 }, [sessionId,useSessions,t])
 function paneContent(view: MeetingTabId) {
  switch (view) {
   case 'summary': return <SummaryView key={sessionId} useTranscript={useTranscript} generate={live.generateSummary} t={t} meetingCopy={meetingCopy}/>
   case 'meeting': return <MeetingView useTranscript={useTranscript} useMeetingState={useMeetingState} onRefine={meetingId=>{
    if (refineProvider) live.refine(meetingId,refineProvider)
    else openSpeechSetup('refine')
   }} recordings={live.recordings} t={meetingCopy}/>
   case 'assist': return <AssistView useTranscript={useTranscript} useAssistant={useAssistant} useAssistantRecords={useAssistantRecords} live={live} t={meetingCopy}/>
   case 'chat':
   case 'trajectory': return renderFactorySlot('conversation.content',{variant:'embedded',phase:'active',hero:false},{slots:{views:conversationViews[view]}})
  }
 }
 function renderPane(view: MeetingTabId, position: 'top' | 'bottom') {
  const top = position === 'top'
  return <section key={view} id={`${id}-${view}`} className="meeting-content" data-view={view} data-pane={position}
   role={top ? 'tabpanel' : undefined} aria-labelledby={top ? `${id}-${view}-tab` : undefined} aria-label={top ? undefined : t(view)}>
   {view === 'trajectory' && <UsageView state={usage} detail t={t}/>}
   {paneContent(view)}
  </section>
 }
 const splitStyle = { '--meeting-split-top': `${splitHeight}fr`, '--meeting-split-bottom': `${100 - splitHeight}fr` } as CSSProperties
 return <div className="meeting-panes" data-split={splitVisible} style={splitVisible ? splitStyle : undefined}>
    {renderPane(tab,'top')}
    {splitVisible && <div className="meeting-split-picker">
     <SplitDivider label={t('resizeSplit')} controls={`${id}-${tab}`} value={splitHeight} resize={setSplitHeight}
      save={percent => { setSplitHeight(percent); writeSplitHeight(percent) }} />
     <label>{t('lowerPane')}
      <select value={lower} onChange={event=>{
       const view = MEETING_TABS.find(value=>value===event.currentTarget.value && value!==tab)
       if (view !== undefined) selectLower(view)
      }}>
       {MEETING_TABS.filter(view=>view!==tab).map(view=><option key={view} value={view}>{t(view)}</option>)}
      </select>
     </label>
    </div>}
    {splitVisible && renderPane(lower,'bottom')}
 </div>
}
export async function apply(ctx) {
 try {
 await ctx.remote.$mount(meetingRemote)
 ctx.inject(['remote.meeting'], ctx => {
 installMeetings(ctx)
 ctx.inject(['meetings'], ctx => {
 installMeetingViews(ctx)
 ctx.effect(()=>ctx.locale.register(NS,{zh,en}),'meeting: shell locale')
 const t = ctx.locale.bind(NS)
 const acquire = id => ctx.sessions.retain(id,{source:'controllerOperation'})
 const removeMeeting = async id => {
  await ctx.uiWorkspace.archiveSession(id)
  await ctx.meetings.deleteMeeting(id)
 }
 const listRemoved = () => ctx.meetings.deletedMeetings()
 const loadUsage = async (id: string | null) => {
  const result = await ctx.remote.meeting.meetingUsage(id)
  if (!result.ok) throw result.error
  return result.value
 }
 const loadSpeechEnvironment = async () => {
  const result = await ctx.remote.meeting.environment()
  if(!result.ok) throw result.error
  return result.value
 }
 const credentials = {
  describe: async ref => {const result=await ctx.remote.credentials.describe([ref]);if(!result.ok)throw result.error;return result.value[ref]},
  store: async (ref,value) => {const result=await ctx.remote.credentials.set(ref,value);return result.ok?undefined:result.error.message},
 }
 const create = async () => {
  const cwd = await ctx.meetings.createMeetingDirectory()
  const id = await ctx.sessions.create({cwd})
  await ctx.sessions.using(id,{source:'controllerOperation'},async reference=>{
   await reference.ready
   const result = await reference.binding.session.rename(`${t('meeting')} ${new Intl.DateTimeFormat(t('meeting')==='会议' ? 'zh-CN' : 'en', {month:'long',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date())}`)
   if(!result.ok) throw new Error(result.error.message)
  })
  await ctx.uiWorkspace.archiveSession(id)
  return id
 }
 ctx.effect(()=>ctx.slots.inject('sidebar.panellist',()=>ctx.slots.register({name:'sidebar.panellist',id:PANEL,order:-1,label:()=>t('title')},MeetingIcon)),'meeting: launcher')
 ctx.effect(()=>ctx.slots.inject('main',()=>ctx.slots.register({name:'main',key:PANEL},()=>null)),'meeting: navigation')
 ctx.effect(()=>ctx.slots.inject('shell.overlay',()=>ctx.slots.register({name:'shell.overlay',id:'meeting-shell',locale:NS,children:{'meeting.shell.body':{kind:'single',scope:'session'},'meeting.shell.controls':{kind:'single',scope:'session'}},inject:()=>({acquire,create,removeMeeting,listRemoved,vocabulary:ctx.meetings,loadSpeechEnvironment,loadUsage,credentials,meetingCopy:ctx.locale.bind('meeting'),leave:()=>ctx.layout.selectPanel(null)})},Shell)),'meeting: shell')
 ctx.effect(()=>ctx.slots.inject('meeting.shell.body',()=>ctx.slots.register({name:'meeting.shell.body',locale:NS,inject:id=>{
 const binding = ctx.sessions.binding(id)
 const target = ctx.uiConversation.binding(binding).target('meeting')
 const transcript = {getSnapshot:()=>target.getSnapshot() ?? EMPTY_MEETING_SNAPSHOT,subscribe:listener=>target.subscribe(listener)}
 const assistant = ctx.meetings.assistant(id)
 const meetingView = ctx.meetings.view(id)
 const recordings = {
  list: () => meetingView.recordings(),
  url: meetingId => `${meetingView.recordingUrl(meetingId)}&disposition=inline`,
  downloadUrl: meetingId => meetingView.recordingUrl(meetingId),
 }
 let prior = assistant.state.getSnapshot().answers
 let records = prior.map(answer=>({...answer,kind:'suggestion',mode:'instant'}))
 const assistantRecords = {subscribe:listener=>assistant.state.subscribe(listener),getSnapshot:()=>{const next=assistant.state.getSnapshot().answers;if(next!==prior){prior=next;records=next.map(answer=>({...answer,kind:'suggestion',mode:'instant'}))}return records}}
 return {hooks:{transcript,meetingState:meetingView.state,assistant:assistant.state,assistantRecords},meetingCopy:ctx.locale.bind('meeting'),live:{generateSummary:async meetingId=>{const result=await ctx.remote.meeting.generateMeetingSummary(id,meetingId);if(!result.ok)throw new Error(result.error.message)},recordings,refine:(meetingId,provider)=>{void ctx.meetings.view(id).refine(meetingId,provider)},mount:()=>assistant.mount(true),setMode:mode=>assistant.setMode(mode),testQuestion:text=>assistant.testQuestion(text),selectModel:selection=>assistant.selectModel(selection),loadModels:async()=>{const result=await ctx.remote.session.modelCatalog();if(!result.ok)throw new Error(result.error.message);return result.value}}}
 }},Body)),'meeting: body')
 ctx.effect(()=>ctx.slots.inject('meeting.shell.controls',()=>ctx.slots.register({name:'meeting.shell.controls',locale:'meeting',inject:id=>{
  ctx.uiConversation.binding(id).activate('meeting')
  const view = ctx.meetings.view(id)
  return {view,hooks:{meetingState:view.state},browser:pageBrowser}
 }},MeetingTab)),'meeting: controls')
 ctx.effect(()=>ctx.slots.inject('main',()=>{if(launchedAsMeetingApp())ctx.layout.selectPanel(PANEL);return()=>{if(ctx.layout.panelInfo.getSnapshot().activePanelId===PANEL)ctx.layout.selectPanel(null)}}),'meeting: start the installed meeting app in its own shell')
 })
 })
 } catch(error) { console.error('[meeting] activation failed',error);throw error }
}
