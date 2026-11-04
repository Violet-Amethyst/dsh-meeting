import test from 'node:test'
import assert from 'node:assert/strict'
import { Context, Service } from '@deepseek-ai/cordis'
import {compatibleEvents,installMeetingPersistence} from '../src/persistence.ts'

test('meeting envelopes survive storage without changing frozen live events',()=>{
 const meeting=Object.freeze({type:'meeting-assistant/model',seq:0,time:1,data:{selection:null}})
 const ordinary=Object.freeze({type:'model/selection',seq:1,time:2,data:{provider:'test',model:'test'}})
 const output=compatibleEvents([meeting,ordinary])
 assert.equal(output[0].ignorable,true)
 assert.equal(meeting.ignorable,undefined)
 assert.equal(output[1],ordinary)
})

test('all Cordis callers share the adapter and disposal restores the provider',async()=>{
 const ctx=new Context()
 const written=[]
 class Persistence extends Service {
  constructor(ctx){super(ctx,'sessionPersistence')}
  async persistBatch(header,events){written.push(...events)}
  async create(){return {append:events=>this.persistBatch({},events),read:async()=>[]}}
  async open(){return this.create()}
 }
 const persistence=new Persistence(ctx)
 const original=persistence.persistBatch
 const fiber=ctx.plugin({inject:['sessionPersistence'],apply:installMeetingPersistence})
 await fiber
 const handle=await ctx.sessionPersistence.create()
 await handle.append([Object.freeze({type:'meeting/segment',seq:0,time:1,data:{text:'test'}})])
 assert.equal(written[0].ignorable,true)
 await persistence.persistBatch({},[{type:'meeting-assistant/note',seq:1,time:2,data:{}}])
 assert.equal(written[1].ignorable,true)
 assert.equal((await handle.read()).length,0)
 await fiber.dispose()
 assert.equal(persistence.persistBatch,original)
 await ctx.fiber.dispose()
})
