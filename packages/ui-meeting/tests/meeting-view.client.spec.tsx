// @vitest-environment jsdom
/** The conversation meeting view renders merged transcript rows and the live partial line. */
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { makeTranslate } from '@deepseek-ai/dsh-client-test-runtime'
import type { MeetingViewState } from '@deepseek-ai/dsh-api-meeting-controller/client'
import type { MeetingId } from '@deepseek-ai/dsh-api-meeting-controller/types'
import { MeetingView, formatClock, transcriptRows, type MeetingViewProps } from '../src/client/MeetingView.tsx'
import type { MeetingSnapshot, MeetingTranscriptSegment } from '../src/client/meeting-contract.ts'
import { en } from '../src/client/locales.ts'

afterEach(cleanup)

const segment = (seq: number, speaker: string, text: string, startMs: number, endMs: number, source: 'mic' | 'others' = speaker === 'me' ? 'mic' : 'others'): MeetingTranscriptSegment =>
  ({ seq, source, speaker, text, startMs, endMs })

function mount(snapshot: MeetingSnapshot, live: Partial<MeetingViewState> = {}) {
  const state: MeetingViewState = { phase: 'idle', connected: true, partials: [], uplinks: {}, ...live }
  const props = {
    useTranscript: <S,>(selector: (value: MeetingSnapshot) => S) => selector(snapshot),
    useMeetingState: <S,>(selector: (value: MeetingViewState) => S) => selector(state),
    t: makeTranslate(en),
  } as unknown as MeetingViewProps
  Element.prototype.scrollIntoView = () => {}
  return render(<MeetingView {...props} />)
}

describe('transcriptRows', () => {
  it('orders segments by offset, merges close same-speaker segments of one source, and keeps the first offset', () => {
    expect(transcriptRows([
      segment(1, 'me', 'Hello', 0, 500), segment(3, 'S1', 'Hi', 1300, 1500), segment(2, 'me', 'there', 800, 1200),
      segment(4, 'S1', 'again', 14_000, 14_200), segment(5, 'S1', 'mic side', 14_300, 14_400, 'mic'),
    ])).toMatchObject([
      { key: '1', speaker: 'me', startMs: 0, text: 'Hello there' },
      { key: '3', speaker: 'S1', startMs: 1300, text: 'Hi' },
      { key: '4', speaker: 'S1', startMs: 14_000, text: 'again' },
      { key: '5', speaker: 'S1', startMs: 14_300, text: 'mic side' },
    ])
    expect(transcriptRows([])).toEqual([])
    expect(formatClock(65_000)).toBe('1:05')
    expect(formatClock(3_725_000)).toBe('1:02:05')
    expect(formatClock(-1)).toBe('0:00')
  })
})

describe('MeetingView', () => {
  it('shows the empty message until a meeting exists', () => {
    const view = mount({ meetings: [] })
    expect(view.getByText(en.noTranscript)).toBeTruthy()
  })

  it('renders meetings with speaker rows, status, errors, and live partials for the recording meeting', () => {
    const id = 'm1' as MeetingId
    const view = mount({ meetings: [
      { meetingId: 'm0' as MeetingId, provider: 'p', providerLabel: 'Old', startedAt: 0, stoppedAt: 10, stopReason: 'error', error: 'vendor closed', segments: [segment(1, 'S3', 'earlier', 0, 100), segment(2, 'S9', 'later', 200, 300), segment(3, 'guest', 'unknown', 400, 500)] },
      { meetingId: id, provider: 'p', providerLabel: 'Live', startedAt: 1_000, segments: [segment(4, 'me', 'Hello', 0, 500), segment(5, 'S1', 'Hi', 600, 900)] },
    ] }, {
      phase: 'recording',
      info: { id, provider: 'p', providerLabel: 'Live', sources: { mic: true, others: true }, phase: 'recording', startedAt: 1_000, segments: 2 },
      partials: [{ source: 'mic', speaker: 'me', text: 'typing…' }, { source: 'others', speaker: 'S2', text: 'hmm' }],
    })
    expect(view.getByText('Old')).toBeTruthy()
    expect(view.getByText('vendor closed')).toBeTruthy()
    expect(view.getByText(en.stopped)).toBeTruthy()
    expect(view.getByText('Hello')).toBeTruthy()
    expect(view.getByText('typing…')).toBeTruthy()
    expect(view.getByText('hmm')).toBeTruthy()
    expect(view.getByText('Speaker 2')).toBeTruthy()
    expect(view.getAllByText(en.me).length).toBe(2)
    expect(view.container.querySelectorAll('[data-meeting-id]')).toHaveLength(2)
  })

  it('shows no partials while a stored meeting is not the recording one', () => {
    const view = mount({ meetings: [{ meetingId: 'm1' as MeetingId, provider: 'p', providerLabel: 'P', startedAt: 1, segments: [segment(1, 'me', 'x', 0, 1)] }] }, {
      phase: 'recording', partials: [{ source: 'mic', speaker: 'me', text: 'ghost' }],
    })
    expect(view.queryByText('ghost')).toBeNull()
    cleanup()
    const idle = mount({ meetings: [{ meetingId: 'm1' as MeetingId, provider: 'p', providerLabel: 'P', startedAt: 1, segments: [] }] }, { phase: 'stopped' })
    expect(idle.container.querySelectorAll('[data-meeting-id]')).toHaveLength(1)
  })

  it('renders a live meeting whose events have not arrived yet', () => {
    const id = 'm1' as MeetingId
    const view = mount({ meetings: [] }, {
      phase: 'recording',
      info: { id, provider: 'p', providerLabel: 'Live', sources: { mic: true, others: false }, phase: 'recording', startedAt: 1_000, segments: 0 },
      partials: [{ source: 'mic', speaker: 'me', text: 'soon' }],
    })
    expect(view.queryByText(en.noTranscript)).toBeNull()
    expect(view.queryByText('soon')).toBeNull()
  })
})
