# Meeting

English | [中文](meeting.zh.md)

Meeting mode transcribes a live meeting into the Session with speaker labels. The browser captures audio, the Host streams it to a cloud speech-to-text provider, every final segment becomes a Session event, and the model reads the transcript as runtime context.

## Packages

| Package | Role |
|---|---|
| [`dsh-asr`](../../packages/asr/asr/README.md) | Provider registry `ctx.asr`, the stream contract, shared WebSocket transport, key resolution |
| [`dsh-asr-assemblyai`](../../packages/asr/asr-assemblyai/README.md), [`dsh-asr-xai`](../../packages/asr/asr-xai/README.md) | Cloud providers registered on the seam |
| [`dsh-api-meeting-controller`](../../packages/api/meeting-controller/README.md) | Session-owned recordings: audio uplink, provider streams, logged segments, projection, model context, typed Remote |
| [`dsh-client-ui-meeting`](../../packages/client/ui-meeting/README.md) | The sidebar panel, browser capture, and the conversation's meeting view |

## Audio path

The browser captures each enabled channel — the user's microphone, and other participants from a shared tab/screen or an input device — into a 16 kHz `AudioContext` whose worklet cuts 100 ms PCM16 frames. Each channel sends its frames over one WebSocket to `/api/meeting.audio`, guarded by the same trust fence and cookie authentication as `/api`. The Host accepts frames only for a meeting that is recording and a channel it enabled; every other socket is closed before a byte reaches a provider. Each channel is one provider stream: the microphone without diarization, labelled `me`; the other participants with diarization, labelled `S1`, `S2`, … in order of first appearance.

## Events

| Event | Records |
|---|---|
| `meeting/start` | Provider, provider label, language, and enabled channels of a new recording |
| `meeting/segment` | One final transcript segment: channel, speaker label, text, and millisecond offsets |
| `meeting/stop` | Why the recording ended (`user`, `error`, `session-closed`), the segment count, and the failure message when a provider ended it |
| `meeting/refine-start` | A whole-recording re-transcription of a stopped meeting began, with its provider |
| `meeting/refined` | The provider's transcript of the full recording: segments with `S<n>` speakers; it replaces the meeting's live segments in every fold |
| `meeting/refine-failed` | The re-transcription failed; the live segments stay in effect |

The `meeting` projection folds these into one record per meeting; its client view carries the active meeting and counts. The `meeting:transcript` runtime context renders every recorded segment for the model, trimmed from the front to the configured character budget. Partial (provisional) text reaches browser followers only and is never logged. The [persistence change record](../persistence-changes/2026-09-21-meeting-events.md) acknowledges the first three events; the refinement events are `meeting/*` events and are stored as ignorable like them, and their [persistence change record](../persistence-changes/) is not yet written.

**Whole-recording re-transcription.** When `autoRefine` is on (the default) and a meeting stops with a saved recording, the Host sends the mixed WAV to `refineProvider` (default: the meeting's provider, then any registered provider with `transcribeFile`: xAI and AssemblyAI) in one request, then logs `meeting/refined`. `refineMeeting(meetingId)` repeats it for a stopped meeting. The earlier `meeting/segment` events stay in the log. The WAV mixes the microphone and shared channels, so refined speakers are always `S<n>`; the live `me` label is not reproduced.

**Live windows.** While a meeting records, every `liveRefineIntervalMs` (default 2 minutes; `0` disables) the Host cuts the audio since the previous window (plus `liveRefineOverlapMs` of context) from the raw part files, sends it to the refine provider, and logs `meeting/refined` with a `range`. The window ends `liveRefineTailMs` before the newest audio so it never competes with text the live stream is still finalizing. Inside the range the refined segments replace the live ones, speakers keep the live label they overlap most, and any later live segment that starts inside an already refined range is ignored. A failed window logs `meeting/refine-failed` and the next tick tries again. Stopping the meeting cancels an unfinished window and then runs the whole-recording pass.

## Browser surface

The Session-owned assistant retains one committed background Note and separate private answers. Observe refreshes background periodically; Instant pauses automatic updates. Both modes allow manual save and regeneration; saved Notes stay pinned until an explicit regeneration succeeds. Final speech is assembled into bounded speaker/channel turns; provisional text never triggers answer generation. Question tracking and streamed answering use separate cancellable requests on the independently selected assistance model route. Only an active Assist viewer permits automatic inference; recording ownership is independent. See the [controller contract](../../packages/api/meeting-controller/README.md#private-meeting-assistance) and [persistence record](../persistence-changes/2026-09-23-meeting-assistant.md).

The right sidebar's Meeting mode tab chooses sources, provider, and language, stores provider keys through the credentials domain, and starts or stops the recording; the conversation's Meeting view renders the transcript from the log with the live partial line. The [decision record](../../.agents/notes/implemented/architecture/2026-09-21-meeting-mode.md) explains the two-stream speaker attribution and the audio-only-while-recording rule.

<!-- BEGIN GENERATED cordis-surface (gen-cordis-catalog.ts) — do not edit between markers -->

<a id="cordis-surface"></a>

## Cordis API

Generated from source by `scripts/gen-cordis-catalog.ts` (verified fresh by `pnpm run verify-cordis-catalog` in doc-sync; regenerate with `pnpm run gen-cordis-catalog`) — the language sides differ only in locale-specific paired document paths. Signature blocks use a `ts cordis-catalog` fence and keep the original source JSDoc; dispatch modes are defined in the [primer](../cordis-primer.md#dispatch-modes), and the framework-inherited `ctx` API lives in [cordis-api/inherited.md](../cordis-api/inherited.md).

<a id="ctxasr--asrregistry"></a>

### `ctx.asr` — `AsrRegistry`

Provider registry: register with a disposer, look up by id, list for pickers.

```ts cordis-catalog
/**
 * Register one provider for the calling fiber's lifetime.
 * @param provider - provider whose `id` is the registry key.
 * @returns the disposer removing it; disposal also rides the calling fiber.
 * @throws when a provider with the same id is registered.
 */
register(provider: AsrProvider): () => void

/**
 * Resolve a provider or fail loud.
 * @param id - registered provider id.
 * @returns the provider.
 * @throws when no provider carries that id.
 */
get(id: AsrProviderId): AsrProvider

/**
 * Describe every registered provider in registration order.
 * @returns ids and labels for pickers.
 */
list(): AsrProviderInfo[]
```

Source: [`packages/asr/asr/src/index.ts`](../../packages/asr/asr/src/index.ts)

<a id="ctxmeetingcontroller--meetingcontroller"></a>

### `ctx.meetingController` — `MeetingController`

Typed Remote control of Session meeting recordings and their live transcript stream.

```ts cordis-catalog
/**
 * Enroll (or re-enroll) the harness user's voice for mic-channel verification, replacing any
 * previously enrolled voice.
 * @param request - the voiceprint provider id and a reference clip as base64 PCM16.
 * @throws a `meeting/voice-not-enrolled` RemoteError when the voiceprint seam is not mounted or
 * `request.providerId` is not registered on it.
 */
@Remote async enrollVoice(request: EnrollVoiceRequest): Promise<void>

/**
 * Whether a voice is currently enrolled for mic-channel verification.
 * @returns `true` once `enrollVoice` has succeeded at least once on this deployment; `false`
 * when nothing is enrolled yet, or the voiceprint seam is not mounted.
 */
@Remote async voiceEnrolled(): Promise<boolean>

/**
 * Create the working directory for a new meeting Session, so the meeting's files never land in a code workspace.
 * @returns the absolute directory, named by Host-local date and time under the meetings root.
 */
@Remote async createMeetingDirectory(): Promise<string>

/**
 * List the Session's saved recordings, oldest first.
 * @param agent - Session owner supplied by the Gateway.
 * @returns each finished WAV with its start time, duration, and size; recordings still running or never saved are absent.
 */
@Remote async recordings(agent: Agent): Promise<MeetingRecordingInfo[]>

/**
 * Describe the providers a browser can pick and the deployment defaults.
 * @returns registered providers and defaults; the default provider may be absent from the list when misconfigured.
 */
@Remote environment(): MeetingEnvironment

/**
 * Follow shared background and private answers without starting audio capture.
 * @param agent - Session owner.
 * @param active - permits automatic inference while following.
 * @param signal - viewer lifetime.
 * @returns shared Note and private answer snapshots.
 */
@Remote({ mode: 'stream' }) followAssistant(agent: Agent, active: boolean, signal: AbortSignal): AsyncIterable<AssistantSnapshot>

/**
 * Change only the meeting assistance model; null restores its configured default.
 * @param agent - owning Session.
 * @param selection - independent auxiliary model selection.
 */
@Remote async selectAssistantModel(agent: Agent, selection: AssistantModelSelection | null): Promise<void>

/**
 * Change the authoritative mode and cancel superseded requests.
 * @param agent - Session owner.
 * @param mode - freezes Note or resumes observation updates.
 */
@Remote assistantMode(agent: Agent, mode: 'observe' | 'instant'): void

/**
 * Save and pin replacement background in either mode; automatic Observe refresh cannot overwrite it.
 * @param agent - Session owner.
 * @param text - replacement background within the configured limit.
 */
@Remote saveAssistantNote(agent: Agent, text: string): void

/**
 * Regenerate background in either mode, even without new speech. Successful refresh unpins the saved background.
 * @param agent - Session owner.
 */
@Remote refreshAssistantNote(agent: Agent): void

/**
 * Start one meeting: open a provider stream per enabled source and log `meeting/start`.
 * @param agent - Session owner supplied by the Gateway.
 * @param request - provider, language, and sources.
 * @param signal - request cancellation while providers connect.
 * @returns the recording meeting.
 */
@Remote async start(agent: Agent, request: MeetingStartRequest, signal: AbortSignal): Promise<MeetingInfo>

/**
 * Stop the recording meeting: end provider streams, wait for their final segments, log `meeting/stop`.
 * @param agent - Session owner supplied by the Gateway.
 * @param meetingId - the meeting to stop; a stale id is refused.
 * @returns the stopped meeting.
 */
@Remote async stop(agent: Agent, meetingId: MeetingId): Promise<MeetingInfo>

/**
 * Follow the Session's meeting state: a snapshot, then partial text and state changes.
 * @param agent - Session owner supplied by the Gateway.
 * @param signal - physical stream cancellation.
 * @returns ordered frames for this follower.
 */
@Remote({ mode: 'stream' }) follow(agent: Agent, signal: AbortSignal): AsyncIterable<MeetingFrame>
```

Types: [Agent](core.md)

Source: [`packages/api/meeting-controller/src/index.ts`](../../packages/api/meeting-controller/src/index.ts)

<a id="ctxvoiceprint--voiceprintregistry"></a>

### `ctx.voiceprint` — `VoiceprintRegistry`

Provider registry: register with a disposer, look up by id, list for pickers.

```ts cordis-catalog
/**
 * Register one provider for the calling fiber's lifetime.
 * @param provider - provider whose `id` is the registry key.
 * @returns the disposer removing it; disposal also rides the calling fiber.
 * @throws when a provider with the same id is registered.
 */
register(provider: VoiceprintProvider): () => void

/**
 * Resolve a provider or fail loud.
 * @param id - registered provider id.
 * @returns the provider.
 * @throws when no provider carries that id.
 */
get(id: VoiceprintProviderId): VoiceprintProvider

/**
 * Describe every registered provider in registration order.
 * @returns ids and labels for pickers.
 */
list(): VoiceprintProviderInfo[]
```

Source: [`packages/asr/voiceprint/src/index.ts`](../../packages/asr/voiceprint/src/index.ts)
<!-- END GENERATED cordis-surface -->
