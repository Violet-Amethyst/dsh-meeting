// @vitest-environment jsdom
/** Shared facts remain synchronized while private outputs stay outside Meeting. */
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { bindSnapshotSelector, makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import type { MeetingId, AssistantSnapshot } from '@deepseek-ai/dsh-api-meeting-controller/types'
import { AssistView, type AssistViewProps } from '../src/client/AssistView.tsx'
import { AssistModelSelect } from '../src/client/AssistModelSelect.tsx'
import { AssistTimeline } from '../src/client/AssistTimeline.tsx'
import { MeetingView, type MeetingViewProps } from '../src/client/MeetingView.tsx'
import { assistTimeline } from '../src/client/meeting-turn-model.ts'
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

it('shows Flash as the Instant default before the provider route becomes available', () => {
  const catalog = { default: { provider: 'test', model: 'chat-model' }, routableProviders: [], groups: [], failures: [] }
  const select = async () => {}
  const t = makeTranslate(en)
  const view = render(<AssistModelSelect assistant={{ ...emptyAssistant, mode: 'instant' }} catalog={catalog} select={select} t={t} />)
  expect(view.getByText(t('assistModelDefault', { model: 'DeepSeek-V4.1-Flash' }))).toBeTruthy()
  view.rerender(<AssistModelSelect assistant={{ ...emptyAssistant, defaultModel: catalog.default }} catalog={catalog} select={select} t={t} />)
  expect(view.getByText(t('assistModelDefault', { model: 'chat-model' }))).toBeTruthy()
})

it('borrows segment identities and interleaves records without mutating the meeting', () => {
  const timeline = assistTimeline(original, records)
  const first = timeline[0]
  expect(first?.kind === 'human' && first.group.segments[0]).toBe(original.meetings[0]!.segments[0])
  expect(timeline.map(item => item.kind)).toEqual(['human', 'human', 'suggestion', 'human'])
  expect(original.meetings[0]!.segments).toHaveLength(3)
  expect(assistTimeline({ meetings: [] }, records)).toEqual([])
})

it('uses the corresponding Meeting color on each Assist speaker bubble', () => {
  const meeting = original.meetings[0]!
  const [mine, second, third] = meeting.segments
  const snapshot: MeetingSnapshot = { meetings: [{ ...meeting, segments: [
    mine!, { ...second!, speaker: 'S2' }, { ...third!, speaker: 'S3' },
  ] }] }
  const t = makeTranslate(en)
  const props = { t, useTranscript: (select: (value: MeetingSnapshot) => unknown) => select(snapshot),
    useMeetingState: (select: (value: unknown) => unknown) => select({ phase: 'idle', partials: [], connected: true, uplinks: {} }),
  } as unknown as MeetingViewProps
  Element.prototype.scrollIntoView ??= () => {}
  const view = render(<><MeetingView {...props} /><AssistTimeline items={assistTimeline(snapshot, [])} t={t} /></>)
  const colors = [en.me, 'Speaker 2', 'Speaker 3'].map(label => {
    const [meetingLabel, assistLabel] = view.getAllByText(label)
    const bubble = assistLabel?.closest('[data-assist-side="human"]')
    const shared = [...(meetingLabel?.classList ?? [])].find(name => bubble?.classList.contains(name))
    expect(shared).toBeTruthy()
    return shared
  })
  expect(new Set(colors).size).toBe(3)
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
      { ...original.meetings[0]!.segments[0]!, speaker: 'S2', text: 'Corrected words', startMs: 1000, endMs: 1020 },
      { ...original.meetings[0]!.segments[1]!, source: 'mic', speaker: 'S2', text: 'continued.', startMs: 8000, endMs: 9000 },
    ] }] })
  })
  expect(view.queryByText('My actual words')).toBeNull()
  expect(view.getByText('Corrected words')).toBeTruthy()
  expect(view.getByText('Corrected words continued.')).toBeTruthy()
  expect(view.container.querySelectorAll('[data-assist-side="human"]')).toHaveLength(1)
  expect(view.container.querySelector('[data-meeting-view]')!.textContent).toContain('Speaker 2')
  expect(view.container.querySelector('[data-assist-side="human"] strong')!.textContent).toBe('Speaker 2')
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
