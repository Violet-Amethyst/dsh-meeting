import test from 'node:test'
import assert from 'node:assert/strict'
import {meetingEventIdentity} from '../../support/event-identity.ts'
import {meetingProjection} from '../../packages/meeting-controller/src/projection.ts'
import {assistantProjection} from '../../packages/meeting-controller/src/assistant-projection.ts'
import {meetingDefinition, MeetingSnapshotBuilder} from '../../packages/ui-meeting/src/client/meeting-definitions.ts'
import {summarizeMeeting} from '../../packages/meeting-controller/src/meeting-summary.ts'
import {en,zh} from '../../packages/ui-meeting/src/client/locales.ts'
import {speakerLabel} from '../../packages/ui-meeting/src/client/speaker-label.ts'
const source=[
 {type:'meeting/start',seq:0,time:100,data:{meetingId:'m1',provider:'test',providerLabel:'Test'}},
 {type:'meeting/segment',seq:1,time:200,data:{meetingId:'m1',source:'mic',speaker:'me',text:'Test transcript',startMs:0,endMs:100}},
 {type:'meeting/stop',seq:2,time:300,data:{meetingId:'m1',reason:'user'}},
 {type:'meeting-assistant/note',seq:3,time:400,data:{text:'Saved note',version:1,coveredSeq:1,pinned:true}},
 {type:'meeting-assistant/model',seq:4,time:500,data:{selection:{provider:'test',model:'model2'}}},
 {type:'meeting-assistant/mode',seq:5,time:600,data:{mode:'instant'}},
].map(event=>Object.freeze({...event,ignorable:true}))
const migrated=source.map(event=>Object.freeze({...event,type:`plugin:${event.type}`}))
test('DSH migration identities replay the same meeting and assistant state',()=>{
 const fold=(projection,events)=>events.reduce((state,event)=>projection.apply(state,event),projection.init())
 assert.deepEqual(fold(meetingProjection,migrated),fold(meetingProjection,source))
 assert.equal(fold(meetingProjection,migrated).meetings[0].segments[0].text,'Test transcript')
 const assistant=assistantProjection(5000,10)
 assert.deepEqual(fold(assistant,migrated),fold(assistant,source))
 assert.equal(fold(assistant,migrated).note.text,'Saved note')
 assert.equal(fold(assistant,migrated).model.model,'model2')
 assert.equal(migrated[0].type,'plugin:meeting/start')
})
test('conversation transcript matches and folds migrated events',()=>{
 const [start,segment,stop]=migrated
 assert.deepEqual(meetingDefinition.match(start),{id:'m1',role:'start'})
 assert.deepEqual(meetingDefinition.match(segment),{id:'m1',role:'update'})
 let state=meetingDefinition.start({}, {event:start})
 state=meetingDefinition.update({state},{event:segment})
 state=meetingDefinition.update({state},{event:stop})
 assert.equal(state.segments[0].text,'Test transcript')
 assert.equal(state.stoppedAt,300)
 assert.equal(state.segments[0].seq,1)
})
test('conversation correction preserves the original channel of each line', () => {
 const state = [
  { type: 'meeting/segment', seq: 1, data: { meetingId: 'm1', source: 'mic', speaker: 'S2', startMs: 100, endMs: 200, text: 'Local words' } },
  { type: 'meeting/segment', seq: 2, data: { meetingId: 'm1', source: 'others', speaker: 'S2', startMs: 100, endMs: 200, text: 'Remote words' } },
  { type: 'meeting/segment', seq: 3, data: { meetingId: 'm1', source: 'others', speaker: 'S2', startMs: 300, endMs: 400, text: 'Outside range' } },
 ].reduce((prior, event) => meetingDefinition.update({ state: prior }, { event }), meetingDefinition.start({}, { event: source[0] }))
 const corrected = meetingDefinition.update({ state }, { event: { type: 'meeting/corrected', seq: 4, data: {
  meetingId: 'm1', range: { fromMs: 100, toMs: 300 }, segments: [
   { speaker: 'S2', startMs: 100, endMs: 200, text: 'Corrected local' },
   { speaker: 'S2', startMs: 100, endMs: 200, text: 'Corrected remote' },
   { speaker: 'S2', startMs: 200, endMs: 300, text: 'Legacy fallback' },
  ],
 } } })
 assert.deepEqual(corrected.segments.map(segment => [segment.source, segment.text]), [
  ['mic', 'Corrected local'], ['others', 'Corrected remote'], ['others', 'Legacy fallback'], ['others', 'Outside range'],
 ])
})
test('foreign events and durable coordinates remain untouched',()=>{
 const event=Object.freeze({type:'plugin:other/start',seq:50,time:100,data:{}})
 assert.equal(meetingEventIdentity(event),event)
 assert.deepEqual(meetingEventIdentity(migrated[1]),source[1])
})

test('a generated summary and a recording tombstone replay independently in both views', () => {
 const startSecond = { ...source[0], seq: 6, data: { ...source[0].data, meetingId: 'm2' } }
 const summary = { status: 'complete', text: '## 决议\n- 周一交付' }
 const completed = { type: 'meeting/summary', data: { meetingId: 'm1', summary } }
 const deleted = { type: 'meeting/deleted', data: { meetingId: 'm2' } }
 const result = [...source, startSecond, completed, deleted].reduce((state,event)=>meetingProjection.apply(state,event),meetingProjection.init())
 assert.deepEqual(result.meetings.map(meeting => [meeting.meetingId, meeting.summary]), [['m1', summary]])
 const builder = new MeetingSnapshotBuilder()
 const first = meetingDefinition.update({ state: meetingDefinition.start({}, {event: source[0]}) }, {event: completed})
 const second = meetingDefinition.update({ state: meetingDefinition.start({}, {event: startSecond}) }, {event: deleted})
 assert.deepEqual(builder.replace({nodes: [{key:'m1',data:first},{key:'m2',data:second}]}).meetings.map(m => m.summary), [summary])
})

test('the DeepSeek summary receives the full transcript in order and rejects a partial response', async () => {
 const meeting = { segments: [
  { startMs: 4000, endMs: 5000, speaker: 'S2', text: 'Agree to ship on Monday.' },
  { startMs: 1000, endMs: 2000, speaker: 'S1', text: 'Review the delivery plan.' },
 ] }
 const config = { provider: 'deepseek-official', model: 'deepseek-flash', reasoningEffort: 'low' }
 const requests = []
 const fake = reason => ({get:() => ({stream: async function* (request) {
  requests.push(request)
  yield {type:'text-delta',text:'## 决议\n- 周一交付'}
  yield {type:'finish',reason:{kind:reason}}
 }})})
 const agent = {id:'session'}
 const signal = new AbortController().signal
 assert.equal(await summarizeMeeting(fake('stop'),agent,meeting,config,signal),'## 决议\n- 周一交付')
 const request = requests[0]
 assert.equal(request.provider,'deepseek-official')
 assert.match(request.system,/predominant language of the transcript/)
 assert.match(JSON.parse(request.messages[0].content[0].text).transcript,/0:00:01.*Review[\s\S]*0:00:04.*Agree/)
 await summarizeMeeting(fake('stop'),agent,{...meeting,language:'en'},config,signal)
 assert.match(requests.at(-1).system,/in English.*Action items/)
 await summarizeMeeting(fake('stop'),agent,{...meeting,language:'zh'},config,signal)
 assert.match(requests.at(-1).system,/in Simplified Chinese.*后续行动/)
 await summarizeMeeting(fake('stop'),agent,{...meeting,language:'auto'},config,signal)
 assert.match(requests.at(-1).system,/predominant language of the transcript/)
 await assert.rejects(summarizeMeeting(fake('length'),agent,meeting,config,signal),/length/)
})

test('speaker labels follow the interface language while preserving names', () => {
 const translate = dictionary => (key, values) => dictionary[key].replace('{number}', values?.number)
 assert.equal(speakerLabel('S2',translate(en)),'Speaker 2')
 assert.equal(speakerLabel('S2',translate(zh)),'说话人 2')
 assert.equal(speakerLabel('me',translate(zh)),'我')
 assert.equal(speakerLabel('unknown',translate(zh)),'未知发言人')
 assert.equal(speakerLabel('Taylor',translate(zh)),'Taylor')
})
