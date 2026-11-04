import test from 'node:test'
import assert from 'node:assert/strict'
import {meetingEventIdentity} from '../../support/event-identity.ts'
import {meetingProjection} from '../../packages/meeting-controller/src/projection.ts'
import {assistantProjection} from '../../packages/meeting-controller/src/assistant-projection.ts'
import {meetingDefinition} from '../../packages/ui-meeting/src/client/meeting-definitions.ts'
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
test('foreign events and durable coordinates remain untouched',()=>{
 const event=Object.freeze({type:'plugin:other/start',seq:50,time:100,data:{}})
 assert.equal(meetingEventIdentity(event),event)
 assert.deepEqual(meetingEventIdentity(migrated[1]),source[1])
})
