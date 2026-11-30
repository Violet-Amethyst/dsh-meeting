/** Session-local orchestration; injected model and durable writer keep recording independent of inference. */
import { AssistantTurnAssembler, type AssistantSegment, type AssistantTurn, type TurnPolicy } from './assistant-turns.ts'
import type { MeetingId } from './types.ts'

/** The latest committed shared background. Each answer captures one committed version. */
export interface AssistantNote {
  readonly text: string
  readonly version: number
  readonly coveredSeq: number
  /**
   * Set by an explicit save. A pinned background survives the automatic Observe refresh; only an explicit
   * refresh or a later save replaces it. Absent on Notes committed before this field existed, which are
   * treated as unpinned.
   */
  readonly pinned?: boolean
}

/** Answer format: `technical` questions get code with an explanation, `general` ones a spoken reply. */
export type QuestionKind = 'technical' | 'general'

/** Question tracking output, validated by the model adapter before dispatch. */
export type QuestionDecision =
  | { readonly action: 'wait' | 'silent' }
  | { readonly action: 'answer'; readonly question: string; readonly kind: QuestionKind }

/** Explicit model work inputs; user material is data, never control instructions. */
export interface AssistantModel {
  summarize(this: void, note: AssistantNote, signal: AbortSignal, force?: boolean): Promise<{ text: string; coveredSeq: number }>
  /** `escalate` re-checks with the deployment's stronger tracking effort. */
  track(this: void, turns: readonly AssistantTurn[], question: string, signal: AbortSignal, escalate?: boolean, afterSeq?: number): Promise<QuestionDecision>
  answer(this: void, note: AssistantNote, question: string, turns: readonly AssistantTurn[], signal: AbortSignal, kind: QuestionKind): AsyncIterable<string>
}

/** Output events for a private suggestion; never written as a meeting segment. */
export type AssistantUpdate =
  | { readonly type: 'note'; readonly note: AssistantNote }
  | { readonly type: 'note-status'; readonly updating: boolean }
  | { readonly type: 'mode'; readonly mode: 'observe' | 'instant'; readonly noteVersion: number }
  | { readonly type: 'answer'; readonly generation: number; readonly meetingId: MeetingId; readonly sourceTurnIds: readonly `${MeetingId}:${number}`[]; readonly text: string; readonly question: string; readonly noteVersion: number; readonly status: 'pending' | 'complete' | 'stale' | 'failed' }
  | { readonly type: 'error'; readonly operation: 'note' | 'track' | 'answer'; readonly message: string }

/** Adjustable scheduling bounds; no provider-specific timings live in the runtime. */
export interface AssistantPolicy extends TurnPolicy {
  /** Delay between automatic background refreshes while Observe is active. */
  readonly observeIntervalMs: number
  /** Final-segment coalescing delay before question tracking. */
  readonly trackDelayMs: number
  /** Maximum streamed answer characters before generation fails. */
  readonly maxAnswerChars: number
}

/** Owns request cancellation, frozen background and latest-question scheduling for one Session. */
export class AssistantRuntime {
  private readonly assembler: AssistantTurnAssembler
  private mode: 'observe' | 'instant' = 'observe'
  private active = false
  private closed = false
  private epoch = 0
  private generation = 0
  private question = ''
  private meetingId: MeetingId | undefined
  private latestOtherSeq = -1
  private trackedThrough = -1
  private attemptedThrough = -1
  private note: AssistantNote
  private summary: AbortController | undefined
  private tracking: AbortController | undefined
  private answering: AbortController | undefined
  private pending: ReturnType<typeof setTimeout> | undefined
  private interval: ReturnType<typeof setInterval> | undefined
  private readonly jobs = new Set<Promise<void>>()

  constructor(
    initial: AssistantNote,
    private readonly policy: AssistantPolicy,
    private readonly model: AssistantModel,
    private readonly publish: (update: AssistantUpdate) => void,
    initialMode: 'observe' | 'instant' = 'observe',
  ) {
    this.mode = initialMode
    this.note = Object.freeze({ ...initial })
    this.assembler = new AssistantTurnAssembler(policy)
  }

  /**
   * Read the committed background independently of panel visibility.
   * @returns the frozen background value.
   */
  background(): AssistantNote { return this.note }

  /** Start collecting question context for a new recording or typed test. */
  beginMeeting(meetingId: MeetingId): void {
    this.assertOpen()
    if (this.meetingId === meetingId) return
    if (this.meetingId !== undefined) {
      this.epoch++
      this.cancelWork()
    }
    this.meetingId = meetingId
    this.assembler.reset()
    this.question = ''
    this.latestOtherSeq = this.trackedThrough = this.attemptedThrough = -1
  }

  /** Finish processing the last recorded speech while the Host still owns the assistant. */
  async finishMeeting(meetingId: MeetingId): Promise<void> {
    if (this.closed || this.meetingId !== meetingId) return
    const hadSummary = this.summary !== undefined
    if (this.mode === 'observe') this.refreshNote()
    await this.drainMeeting(meetingId)
    if (this.closed || this.meetingId !== meetingId) return
    if (hadSummary && this.mode === 'observe') {
      this.refreshNote()
      await this.drainMeeting(meetingId)
    }
    if (this.meetingId === meetingId) {
      this.meetingId = undefined
      this.latestOtherSeq = this.attemptedThrough
    }
  }

  /**
   * Lock immediately without awaiting an in-flight summary.
   * @param mode - explicit user selection.
   */
  setMode(mode: 'observe' | 'instant'): void {
    this.assertOpen()
    if (this.mode === mode) return
    this.publish({ type: 'mode', mode, noteVersion: this.note.version })
    this.cancelWork(true)
    this.mode = mode
    this.attemptedThrough = this.trackedThrough
    this.reschedule()
    this.scheduleTrack()
  }

  /**
   * Grant inference permission without replaying historical questions.
   * @param active - whether the Host permits automatic inference.
   */
  setActive(active: boolean): void {
    this.assertOpen()
    if (this.active === active) return
    this.active = active
    this.epoch++
    this.cancelWork()
    this.reschedule()
  }

  /**
   * Save and pin background in either mode. Pending inference is cancelled so future answers use this version.
   * @param text - user's replacement background.
   */
  editNote(text: string): void {
    this.assertOpen()
    this.epoch++
    this.cancelWork()
    this.question = ''
    this.publish({ type: 'note-status', updating: false })
    const next = Object.freeze({ ...this.note, text, version: this.note.version + 1, pinned: true })
    this.publish({ type: 'note', note: next })
    this.note = next
  }

  /**
   * Retain final speech; only other-participant speech can trigger advice.
   * @param segment - finalized speech only.
   */
  accept(segment: AssistantSegment): void {
    this.assertOpen()
    if (this.meetingId !== undefined && segment.meetingId !== this.meetingId) return
    const turn = this.assembler.accept(segment)
    if (turn?.identity !== 'other') return
    this.latestOtherSeq = segment.seq
    this.scheduleTrack()
  }

  private scheduleTrack(): void {
    if (!this.active || this.mode !== 'instant' || this.tracking || this.pending !== undefined
      || this.latestOtherSeq <= this.attemptedThrough) return
    // Bound the batching window and let an in-flight classifier settle while later turns accumulate.
    this.pending = setTimeout(() => {
      this.pending = undefined
      this.launch(this.track())
    }, this.policy.trackDelayMs)
  }

  private async drainMeeting(meetingId: MeetingId): Promise<void> {
    while (!this.closed && this.meetingId === meetingId) {
      if (this.pending !== undefined) {
        clearTimeout(this.pending)
        this.pending = undefined
        this.launch(this.track())
      }
      if (this.jobs.size === 0) return
      await Promise.allSettled(this.jobs)
    }
  }

  /**
   * Refresh authorized sources. Automatic updates are skipped in Instant mode; explicit refresh works in either mode.
   * @param explicit - true for a direct user request, which also unpins a previously saved background; false
   * (default) for the automatic Observe refresh, which is skipped while the background is pinned.
   */
  refreshNote(explicit = false): void {
    this.assertOpen()
    if (!explicit && (this.mode === 'instant' || this.note.pinned)) return
    if (this.summary) return
    const abort = new AbortController()
    this.summary = abort
    this.publish({ type: 'note-status', updating: true })
    const epoch = this.epoch
    const note = this.note
    this.launch((async () => {
      try {
        const result = await this.model.summarize(note, abort.signal, explicit)
        if (abort.signal.aborted || this.epoch !== epoch || this.summary !== abort) return
        if (!explicit && result.text === note.text && result.coveredSeq === note.coveredSeq) return
        if (explicit) {
          this.tracking?.abort()
          this.answering?.abort()
          this.question = ''
        }
        const next = Object.freeze({ text: result.text, coveredSeq: result.coveredSeq, version: note.version + 1, pinned: false })
        this.publish({ type: 'note', note: next })
        this.note = next
      } catch (error) {
        if (!abort.signal.aborted) this.error('note', error)
      } finally {
        if (this.summary === abort) {
          this.summary = undefined
          this.publish({ type: 'note-status', updating: false })
        }
      }
    })())
  }

  /** Cancel and await every owned request; no output may arrive after settlement. */
  async dispose(): Promise<void> {
    if (this.closed) { await Promise.all(this.jobs); return }
    this.closed = true
    this.epoch++
    this.cancelWork()
    if (this.interval !== undefined) clearInterval(this.interval)
    await Promise.all(this.jobs)
  }

  private async track(): Promise<void> {
    const abort = new AbortController()
    this.tracking = abort
    const turns = this.assembler.snapshot()
    const epoch = this.epoch
    const through = this.latestOtherSeq
    const after = this.trackedThrough
    try {
      let result = await this.model.track(turns, this.question, abort.signal, false, after)
      if (abort.signal.aborted || epoch !== this.epoch || this.tracking !== abort) return
      // A fast tracker can echo the prior question instead of reading new speech; a stronger pass decides.
      if (result.action === 'answer' && this.question !== '' && result.question === this.question) {
        result = await this.model.track(turns, this.question, abort.signal, true, after)
        if (abort.signal.aborted || epoch !== this.epoch || this.tracking !== abort) return
      }
      this.trackedThrough = through
      if (result.action !== 'answer' || result.question === this.question) return
      this.question = result.question
      this.answering?.abort()
      const answering = new AbortController()
      this.answering = answering
      this.launch(this.answer(result.question, result.kind, turns, answering, ++this.generation, epoch))
    } catch (error) {
      if (!abort.signal.aborted) this.error('track', error)
    } finally {
      if (this.tracking === abort) {
        this.attemptedThrough = through
        this.tracking = undefined
        this.scheduleTrack()
      }
    }
  }

  private async answer(
    question: string, kind: QuestionKind, turns: readonly AssistantTurn[], abort: AbortController,
    generation: number, epoch: number,
  ): Promise<void> {
    const latest = turns.at(-1)
    if (!latest) throw new Error('Assistant answer requires a source turn')
    const note = this.note
    let text = ''
    const emit = (status: 'pending' | 'complete' | 'stale' | 'failed'): void => {
      this.publish({ type: 'answer', generation, meetingId: latest.meetingId, sourceTurnIds: turns.map(turn => turn.id), text, question, noteVersion: note.version, status })
    }
    try {
      emit('pending')
      for await (const delta of this.model.answer(note, question, turns, abort.signal, kind)) {
        if (abort.signal.aborted || epoch !== this.epoch || generation !== this.generation) break
        text += delta
        if (text.length > this.policy.maxAnswerChars) throw new Error('Assistant answer exceeds configured character limit')
        emit('pending')
      }
      if (!abort.signal.aborted && epoch === this.epoch && generation === this.generation) emit('complete')
      else emit('stale')
    } catch (error) {
      if (abort.signal.aborted) emit('stale')
      else { emit('failed'); this.error('answer', error) }
    } finally {
      if (this.answering === abort) this.answering = undefined
    }
  }

  private reschedule(): void {
    if (this.interval !== undefined) clearInterval(this.interval)
    this.interval = undefined
    if (this.active && this.mode === 'observe') this.interval = setInterval(() =>{  this.refreshNote() }, this.policy.observeIntervalMs)
  }

  private cancelWork(keepAnswer = false): void {
    const summarizing = this.summary !== undefined
    this.summary?.abort()
    this.tracking?.abort()
    this.summary = this.tracking = undefined
    if (!keepAnswer) {
      this.answering?.abort()
      this.answering = undefined
    }
    if (summarizing) this.publish({ type: 'note-status', updating: false })
    if (this.pending !== undefined) clearTimeout(this.pending)
    this.pending = undefined
  }

  private launch(job: Promise<void>): void {
    this.jobs.add(job)
    void job.finally(() => this.jobs.delete(job)).catch(() => { /* A durable-writer failure must not escape into audio delivery. */ })
  }

  private error(operation: 'note' | 'track' | 'answer', error: unknown): void {
    this.publish({ type: 'error', operation, message: error instanceof Error ? error.message : String(error) })
  }

  private assertOpen(): void { if (this.closed) throw new Error('Assistant is disposed') }
}
