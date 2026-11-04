/** Note and Assist share one stream; retiring streams cannot regress the frozen state. */
import { expect, it, vi } from 'vitest'
import type { ClientRemote } from '@deepseek-ai/dsh-api-gateway/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { AssistantSnapshot } from '../src/assistant-data.ts'
import { AssistantView } from '../src/client/assistant.ts'

it('coalesces passive viewers, upgrades inference once, and ignores frames from retired streams', async () => {
  const readers: { send: (value: AssistantSnapshot) => void; dispose: ReturnType<typeof vi.fn> }[] = []
  const gateway = { $stream: () => {
    let receive: ((item: IteratorResult<unknown>) => void) | undefined
    const dispose = vi.fn(async () => {})
    readers.push({ send: value => receive?.({ done: false, value: { value, accept: () => {} } }), dispose })
    return { dispose, [Symbol.asyncIterator]() { return this }, next: () => new Promise((resolve) => { receive = resolve }) }
  } } as unknown as Pick<ClientRemote, '$stream'>
  const view = new AssistantView('s' as SessionId, {} as ClientRemote['meeting'], gateway)
  const detachNote = view.mount(false)
  const detachSecondNote = view.mount(false)
  expect(readers).toHaveLength(1)
  const detachAssist = view.mount(true)
  expect(readers).toHaveLength(2)
  expect(readers[0]?.dispose).toHaveBeenCalledTimes(1)
  const frozen: AssistantSnapshot = { note: { text: 'Frozen', version: 2, coveredSeq: 4, pinned: false }, mode: 'instant', answers: [], error: null }
  readers[1]?.send(frozen)
  await Promise.resolve()
  expect(view.state.getSnapshot()).toEqual(frozen)
  readers[0]?.send({ ...frozen, mode: 'observe', note: { ...frozen.note, text: 'Old', version: 1 } })
  await Promise.resolve()
  expect(view.state.getSnapshot()).toEqual(frozen)
  detachAssist()
  expect(readers).toHaveLength(3)
  detachNote()
  expect(readers[2]?.dispose).not.toHaveBeenCalled()
  detachSecondNote()
  expect(readers[2]?.dispose).toHaveBeenCalledTimes(1)
  await view.dispose()
})

it('reports command transport failures without rejecting detached UI callbacks', async () => {
  const remote = {
    assistantMode: async () => { throw new Error('Offline') },
    refreshAssistantNote: async () => { throw new Error('Unavailable') },
  } as unknown as ClientRemote['meeting']
  const view = new AssistantView('s' as SessionId, remote, {} as Pick<ClientRemote, '$stream'>)
  await view.setMode('instant')
  expect(view.state.getSnapshot().error).toBe('Offline')
  await view.refresh()
  expect(view.state.getSnapshot().error).toBe('Unavailable')
  await view.dispose()
})
