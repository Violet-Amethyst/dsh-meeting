// @vitest-environment jsdom
/** Shared facts remain synchronized while private outputs stay outside Meeting. */
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { bindSnapshotSelector, makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import type { MeetingId, AssistantSnapshot } from '@deepseek-ai/dsh-api-meeting-controller/types'
import { AssistView, type AssistViewProps } from '../src/client/AssistView.tsx'
import { MeetingView, type MeetingViewProps } from '../src/client/MeetingView.tsx'
import { assistTimeline, meetingTurnItems } from '../src/client/meeting-turn-model.ts'
import type { AssistantRecords } from '../src/client/assist-contract.ts'
import type { MeetingSnapshot } from '../src/client/meeting-contract.ts'
import { en } from '../src/client/locales.ts'

afterEach(cleanup)
const meetingId = 'm1' as MeetingId
const original: MeetingSnapshot = { meetings: [{ meetingId, provider: 'test', providerLabel: 'Test', startedAt: 1000,
  segments: [
    { seq: 1, source: 'mic', speaker: 'me', text: 'My actual words', startMs: 0, endMs: 20 },
    { seq: 2, source: 'others', speaker: 'S1', text: 'Their question', startMs: 200, endMs: 300 },
    { seq: 3, source: 'others', speaker: 'unknown', text: 'Unknown voice', startMs: 400, endMs: 500 },
  ] }] }
const records: AssistantRecords = [{ id: 'a1', meetingId, createdAt: 1300, kind: 'suggestion', text: 'Private mock answer',
  sourceTurnIds: [`${meetingId}:2`], mode: 'instant', status: 'complete' }]
const emptyAssistant: AssistantSnapshot = { note: { text: '', version: 0, coveredSeq: -1, pinned: false }, mode: 'observe', answers: [], error: null }

it('borrows segment identities and interleaves records without mutating the meeting', () => {
  expect(meetingTurnItems(original)[0]!.segment).toBe(original.meetings[0]!.segments[0])
  const timeline = assistTimeline(original, records)
  expect(timeline.map(item => item.kind)).toEqual(['human', 'human', 'suggestion', 'human'])
  expect(original.meetings[0]!.segments).toHaveLength(3)
  expect(assistTimeline({ meetings: [] }, records)).toEqual([])
})

it('updates both views from one source, keeps all humans left and mock AI right, and switches mode', () => {
  const transcript = createSnapshotStore(original)
  const store = createSnapshotStore(emptyAssistant)
  const shared = { useTranscript: bindSnapshotSelector(transcript), t: makeTranslate(en) }
  const assistProps = { ...shared, useAssistantRecords: bindSnapshotSelector(createSnapshotStore(records)),
    useAssistant: bindSnapshotSelector(store), live: {
      mount: () => () => {}, loadModels: async () => ({ default: { provider: 'test', model: 'chat' }, routableProviders: [], groups: [], failures: [] }), selectModel: async () => {}, setMode: async (mode: 'observe' | 'instant') => { store.set({ ...store.getSnapshot(), mode }) },
    } } as unknown as AssistViewProps
  const meetingProps = { ...shared, useMeetingState: (selector: (state: unknown) => unknown) =>
    selector({ phase: 'idle', partials: [], connected: true, uplinks: {} }) } as unknown as MeetingViewProps
  Element.prototype.scrollIntoView = () => {}
  const view = render(<><MeetingView {...meetingProps} /><AssistView {...assistProps} /></>)
  expect(view.getAllByText('My actual words')).toHaveLength(2)
  expect(view.container.querySelectorAll('[data-assist-side="human"]')).toHaveLength(3)
  expect(view.container.querySelector('[data-assist-speaker="me"]')?.textContent).toContain('My actual words')
  expect(view.container.querySelectorAll('[data-assist-speaker="other"]')).toHaveLength(2)
  expect(view.getByText('Suggested reply')).toBeTruthy()
  expect(view.container.querySelectorAll('[data-assist-side="ai"]')).toHaveLength(1)
  expect(view.container.querySelector('[data-meeting-view]')!.textContent).not.toContain('Private mock answer')
  fireEvent.click(view.getByRole('button', { name: en.assistMode }))
  fireEvent.click(view.getByRole('menuitem', { name: en.assistInstant }))
  expect(store.getSnapshot().mode).toBe('instant')
  fireEvent.click(view.getByRole('button', { name: en.assistMode }))
  fireEvent.click(view.getByRole('menuitem', { name: en.assistObserve }))
  expect(store.getSnapshot().mode).toBe('observe')
  act(() => {
    transcript.set({ meetings: [{ ...original.meetings[0]!, segments: [
      { ...original.meetings[0]!.segments[0]!, speaker: 'S2', text: 'Corrected words' },
    ] }] })
  })
  expect(view.queryByText('My actual words')).toBeNull()
  expect(view.getAllByText('Corrected words')).toHaveLength(2)
  expect(view.container.querySelector('[data-meeting-view]')!.textContent).toContain('S2')
  expect(view.container.querySelector('[data-assist-side="human"] strong')!.textContent).toBe('S2')
})

it('shows an honest empty state without fake output or an inference action', () => {
  const store = createSnapshotStore(emptyAssistant)
  const props = { useTranscript: bindSnapshotSelector(createSnapshotStore<MeetingSnapshot>({ meetings: [] })),
    useAssistantRecords: bindSnapshotSelector(createSnapshotStore<AssistantRecords>([])),
    useAssistant: bindSnapshotSelector(store), t: makeTranslate(en) } as unknown as AssistViewProps
  const view = render(<AssistView {...props} />)
  expect(view.getByText(en.assistUnavailable)).toBeTruthy()
  expect(view.getByText(en.assistEmpty)).toBeTruthy()
  expect(view.queryByRole('button', { name: en.assistModel })).toBeNull()
})
