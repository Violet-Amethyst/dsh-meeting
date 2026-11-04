/** The meeting-owned three-column shell, mounted in DSH's frame overlay. */
import React, { useEffect, useMemo, useState, useRef } from 'react'
import { apply as installMeetings } from '../../packages/meeting-controller/src/client/index.ts'
import { apply as installMeetingViews } from '../../packages/ui-meeting/src/client/index.ts'
import { MeetingTab } from '../../packages/ui-meeting/src/client/MeetingTab.tsx'
import { pageBrowser } from '../../packages/ui-meeting/src/client/audio-capture.ts'
import { MeetingView } from '../../packages/ui-meeting/src/client/MeetingView.tsx'
import { AssistView } from '../../packages/ui-meeting/src/client/AssistView.tsx'
import { MeetingIcon } from '../../packages/ui-meeting/src/client/MeetingIcon.tsx'
import './shell.module.css'
import meetingRemote from './remote-face.ts'
import { EMPTY_MEETING_SNAPSHOT } from '../../packages/ui-meeting/src/client/meeting-definitions.ts'

/** The re-transcription provider last chosen in the meeting panel; the Host falls back when it is absent or cannot transcribe files. */
function rememberedRefineProvider(): string | undefined {
  try { return globalThis.localStorage?.getItem('dsh-meeting:refine-provider') || undefined }
  catch { return undefined /* Storage can be blocked; the Host default applies. */ }
}

export const name = 'dsh-meeting-mode'
export const inject = ['slots','layout','locale','sessions','uiSession','uiConversation','uiWorkspace','remote','remote.credentials','remote.session']
const PANEL = 'meeting'
const NS = 'meeting-shell'
const zh = { title:'会议模式', newMeeting:'新建会议', list:'会议工作区', return:'返回 DSH', empty:'新建一场会议，或从左侧选择已有会议。', unnamed:'未命名会议', chat:'对话', assist:'协助', meeting:'会议', trajectory:'轨迹', controls:'会议控制', loading:'正在打开会议…', retry:'重试', search:'搜索会议', hide:'收起', note:'笔记',save:'保存笔记',refresh:'更新笔记', emptyChat:'在这里讨论会议，或切换到「会议」查看转写。', emptyTrajectory:'开始对话后，模型的执行步骤会显示在这里。' }
const en = { title:'Meeting mode', newMeeting:'New meeting', list:'Meeting workspace', return:'Return to DSH', empty:'Create a meeting or choose one from the list.', unnamed:'Untitled meeting', chat:'Chat', assist:'Assist', meeting:'Meeting', trajectory:'Trajectory', controls:'Meeting controls', loading:'Opening meeting…', retry:'Retry', search:'Search meetings', hide:'Close', note:'Notes',save:'Save notes',refresh:'Refresh notes', emptyChat:'Discuss the meeting here, or switch to Meeting to see the transcript.', emptyTrajectory:'Model steps will appear here after the conversation begins.' }
function meetingLabel(title) {
 return title?.replace(/^会议 \d{4}\/(\d{1,2})\/(\d{1,2}) (\d{1,2}:\d{2}):\d{2}$/, '会议 $1月$2日 $3')
}
export function isMeeting(session) {
 return (session.projectionValues?.meeting?.meetingCount ?? 0) > 0 || /(?:^|\/)\.dsh\/meetings(?:\/|$)/.test(session.cwd ?? '') || (session.title ?? '').startsWith('会议') || (session.title ?? '').startsWith('Meeting ')
}
function Shell({ usePanelInfo, useSessions, acquire, create, leave, renderSlot, SessionProvider, t }) {
 const panel = usePanelInfo(value => value)
 const catalog = useSessions(value => value)
 const [selected,setSelected] = useState(null)
 const [navOpen,setNavOpen] = useState(false)
 const [ready,setReady] = useState(null)
 const [error,setError] = useState('')
 const [pending,setPending] = useState(false)
 const [query,setQuery] = useState('')
 const [retry,setRetry] = useState(0)
 const active = panel.activePanelId === PANEL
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
 const rows = catalog.ids.map(id => catalog.byId[id]).filter(row => row && isMeeting(row)).sort((a,b)=>(b.updatedAt ?? 0)-(a.updatedAt ?? 0))
 const current = selected ?? rows[0]?.id ?? null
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
 return <div ref={shellRef} data-meeting-shell="on" data-nav-open={navOpen} className="meeting-shell">
  <button className="meeting-list-toggle" aria-label={t('list')} aria-expanded={navOpen} onClick={()=>setNavOpen(!navOpen)}>☰</button>
  <aside className="meeting-nav">
   <div data-window-drag className="meeting-brand"><MeetingIcon/>{t('title')}<button className="meeting-nav-close" onClick={()=>setNavOpen(false)}>{t('hide')}</button></div>
   <button className="meeting-primary" onClick={newMeeting} disabled={pending}>{t('newMeeting')}</button>
   <h2>{t('list')}</h2>
   <input aria-label={t('search')} placeholder={t('search')} value={query} onChange={event=>setQuery(event.target.value)}/>
   <div className="meeting-list">{rows.filter(row=>(row.title ?? '').toLowerCase().includes(query.toLowerCase())).map(row=><button key={row.id} data-selected={current===row.id} onClick={()=>{setSelected(row.id);setNavOpen(false)}}>{meetingLabel(row.title) || t('unnamed')}</button>)}</div>
   <button className="meeting-return" onClick={leave}>{t('return')}</button>
  </aside>
  {ready ? <SessionProvider session={ready}>{renderSlot('meeting.shell.body', {})}</SessionProvider>
   : <section className="meeting-empty">{error ? <><p role="alert">{error}</p><button onClick={()=>setRetry(value=>value+1)}>{t('retry')}</button></> : current ? t('loading') : t('empty')}</section>}
 </div>
}
function Body({ sessionId, useSessions, useTranscript, useMeetingState, useAssistant, useAssistantRecords, live, meetingCopy, renderSlot, renderFactorySlot, t }) {
 const [tab,setTab] = useState('meeting')
 const [controlsOpen,setControlsOpen] = useState(false)
 const title = useSessions(value=>value.byId[sessionId]?.title)
 const blank = useSessions(value=>value.byId[sessionId]?.blank ?? true)
 const Views = useMemo(() => function SelectedView({renderSlot}) {
  if(tab==='meeting') return <div className="meeting-owned-view"><MeetingView useTranscript={useTranscript} useMeetingState={useMeetingState} onRefine={live.refine} t={meetingCopy}/></div>
  if(tab==='assist') return <div className="meeting-owned-view"><AssistView useTranscript={useTranscript} useAssistant={useAssistant} useAssistantRecords={useAssistantRecords} live={live} t={meetingCopy}/></div>
  if(tab==='chat' || blank) return <div className="meeting-owned-view">{renderSlot('conversation.session', {view:tab})}{blank && <div className="meeting-chat-empty">{t(tab==='chat' ? 'emptyChat' : 'emptyTrajectory')}</div>}</div>
  return renderSlot('conversation.session', {view:tab})
 }, [tab,useTranscript,useMeetingState,useAssistant,useAssistantRecords,live,meetingCopy,blank,t])
 return <>
  <section className="meeting-main">
   <header data-window-drag><strong>{meetingLabel(title) || t('unnamed')}</strong><button className="meeting-controls-toggle" aria-expanded={controlsOpen} onClick={()=>setControlsOpen(!controlsOpen)}>{t('controls')}</button></header>
   <nav role="tablist" aria-label={t('title')}>{['chat','assist','meeting','trajectory'].map(id=><button key={id} role="tab" aria-selected={tab===id} onClick={()=>setTab(id)}>{t(id)}</button>)}</nav>
   <div className="meeting-content">{renderFactorySlot('conversation.content',{variant:'embedded',phase:'active',hero:false},{slots:{views:Views}})}</div>
  </section>
  <aside className="meeting-controls" data-open={controlsOpen}><button className="meeting-controls-close" onClick={()=>setControlsOpen(false)}>{t('hide')}</button><h2>{t('controls')}</h2>{renderSlot('meeting.shell.controls', {})}{renderSlot('meeting.shell.note', {})}</aside>
 </>
}
function Note({useAssistant, mount, save, refresh, t}) {
 const snapshot=useAssistant(value=>value)
 const [draft,setDraft]=useState(null)
 const [error,setError]=useState('')
 const [busy,setBusy]=useState(false)
 useEffect(()=>mount(),[mount])
 async function update(operation){setBusy(true);setError('');try{await operation();setDraft(null)}catch(error){setError(error.message ?? String(error))}finally{setBusy(false)}}
 return <section className="meeting-note"><h2>{t('note')}</h2><textarea aria-label={t('note')} value={draft ?? snapshot.note.text} onChange={event=>setDraft(event.target.value)}/><div><button disabled={busy || draft===null} onClick={()=>update(()=>save(draft))}>{t('save')}</button><button disabled={busy} onClick={()=>update(refresh)}>{t('refresh')}</button></div>{error && <p role="alert">{error}</p>}</section>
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
 ctx.effect(()=>ctx.slots.inject('shell.overlay',()=>ctx.slots.register({name:'shell.overlay',id:'meeting-shell',locale:NS,children:{'meeting.shell.body':{kind:'single',scope:'session'}},inject:()=>({acquire,create,leave:()=>ctx.layout.selectPanel(null)})},Shell)),'meeting: shell')
 ctx.effect(()=>ctx.slots.inject('meeting.shell.body',()=>ctx.slots.register({name:'meeting.shell.body',locale:NS,children:{'meeting.shell.controls':{kind:'single',scope:'session'},'meeting.shell.note':{kind:'single',scope:'session'}},inject:id=>{
 const binding = ctx.sessions.binding(id)
 const target = ctx.uiConversation.binding(binding).target('meeting')
 const transcript = {getSnapshot:()=>target.getSnapshot() ?? EMPTY_MEETING_SNAPSHOT,subscribe:listener=>target.subscribe(listener)}
 const assistant = ctx.meetings.assistant(id)
 let prior = assistant.state.getSnapshot().answers
 let records = prior.map(answer=>({...answer,kind:'suggestion',mode:'instant'}))
 const assistantRecords = {subscribe:listener=>assistant.state.subscribe(listener),getSnapshot:()=>{const next=assistant.state.getSnapshot().answers;if(next!==prior){prior=next;records=next.map(answer=>({...answer,kind:'suggestion',mode:'instant'}))}return records}}
 return {hooks:{transcript,meetingState:ctx.meetings.view(id).state,assistant:assistant.state,assistantRecords},meetingCopy:ctx.locale.bind('meeting'),live:{refine:meetingId=>{void ctx.meetings.view(id).refine(meetingId,rememberedRefineProvider())},mount:()=>assistant.mount(true),setMode:mode=>assistant.setMode(mode),testQuestion:text=>assistant.testQuestion(text),selectModel:selection=>assistant.selectModel(selection),loadModels:async()=>{const result=await ctx.remote.session.modelCatalog();if(!result.ok)throw new Error(result.error.message);return result.value}}}
 }},Body)),'meeting: body')
 ctx.effect(()=>ctx.slots.inject('meeting.shell.controls',()=>ctx.slots.register({name:'meeting.shell.controls',locale:'meeting',inject:id=>{
  ctx.uiConversation.binding(id).activate('meeting')
  const view = ctx.meetings.view(id)
  return {view,hooks:{meetingState:view.state},browser:pageBrowser,credentials:{describe:async ref=>{const result=await ctx.remote.credentials.describe([ref]);if(!result.ok)throw new Error(result.error.message);return result.value[ref]},store:async(ref,value)=>{const result=await ctx.remote.credentials.set(ref,value);return result.ok?undefined:result.error.message}}}
 }},MeetingTab)),'meeting: controls')
 ctx.effect(()=>ctx.slots.inject('meeting.shell.note',()=>ctx.slots.register({name:'meeting.shell.note',locale:NS,inject:id=>{const view=ctx.meetings.assistant(id);return {hooks:{assistant:view.state},mount:()=>view.mount(false),save:text=>view.save(text),refresh:()=>view.refresh()}}},Note)),'meeting: notes')
 ctx.effect(()=>ctx.slots.inject('main',()=>{ctx.layout.selectPanel(PANEL);return()=>{if(ctx.layout.panelInfo.getSnapshot().activePanelId===PANEL)ctx.layout.selectPanel(null)}}),'meeting: start in own shell')
 })
 })
 } catch(error) { console.error('[meeting] activation failed',error);throw error }
}
