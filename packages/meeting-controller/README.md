---
description: "Session-owned meeting recordings: the browser audio uplink, one provider stream per channel, logged transcript segments, the meeting projection, the transcript context the model reads, and the typed Remote the browser drives."
kind: "package-reference"
---

# @deepseek-ai/dsh-api-meeting-controller

English | [中文](README.zh.md)

## Summary

`dsh-api-meeting-controller` records meetings for a Session. The browser starts a meeting, streams microphone and other-participant audio over a dedicated WebSocket, and follows live state; the Host opens one `ctx.asr` stream per channel, labels speakers, appends every final segment to the Session log, folds the log into the `meeting` projection, and renders the transcript into each model request. Audio is accepted only while that meeting is recording.

## Table of Contents

- [Use this package](#use-this-package)
- [Understand the implementation](#understand-the-implementation)
- [Further Exploration](#further-exploration)
- [Model Experience](#model-experience)
- [Known Limitations and Deferred Work](#known-limitations-and-deferred-work)
- [Dev Note](#dev-note)

-----

<a id="use-this-package"></a>
## Use this package

Mount the controller after the seam and at least one provider, and name the provider the browser preselects:

```yaml
- name: '@deepseek-ai/dsh-api-meeting-controller'
  config:
    defaultProvider: assemblyai
    defaultLanguage: en
```

| Field | Default | Meaning |
|---|---|---|
| `defaultProvider` | (required) | Provider id preselected in the browser; a meeting refuses to start when the requested id is not registered |
| `defaultLanguage` | (unset) | BCP-47 language hint preselected in the browser; unset lets providers detect the language |
| `maxFrameBytes` | `65536` | Largest binary audio frame accepted on the uplink |
| `maxBufferedBytes` | `1048576` | Queued frame bytes per follower before it is disconnected |
| `contextMaxChars` | `20000` | Character budget of the transcript rendered into each model request |
| `meetingsRoot` | `<harness home>/meetings` | Directory holding every meeting directory and saved recording |
| `sessionsRoot` | `<harness home>/sessions` | JSONL Session store root, which a deleted meeting's log moves out of |
| `trashRetentionDays` | `30` | Days a deleted meeting stays under `<meetingsRoot>/.trash` before the next Host start removes it |
| `recordAudio` | `true` | Whether recordings are saved as WAV files; transcription is unaffected |
| `correction.enabled` | `true` | Whether a model corrects the transcript; when on, stopping corrects the rest instead of re-transcribing the whole recording |
| `correction.intervalMs` | `600000` | Milliseconds between live correction passes |
| `correction.provider` / `correction.model` | `deepseek-official` / `deepseek-flash` | Model that corrects; a fast, inexpensive model is intended |
| `correction.reasoningEffort` | `low` | Reasoning effort per request; `off` leaves names uncorrected and learns wrong spellings |
| `correction.maxOutputTokens` | `32000` | Output budget per request, reasoning included |
| `correction.confirmAfterMeetings` | `2` | Meetings after which an automatically learned term is confirmed |
| `correction.confirmHighCertainty` | `true` | Whether a term the model is highly certain of is confirmed at once |
| `correction.maxFavouredTerms` | `100` | Most confirmed terms sent to the speech provider |

The generated [configuration catalog](../../../docs/config-catalog.md#deepseek-aidsh-api-meeting-controller) is the exhaustive source for every accepted field.

### Remote namespace `meeting`

| Method | Effect |
|---|---|
| `environment()` | Registered providers with their credential references, the default provider, the default language, and the registered voiceprint provider id (absent when none is mounted) |
| `start(agentId, request)` | Opens a provider stream per enabled source, appends `meeting/start`, returns the recording meeting; refuses with `meeting/active` while one records and with `meeting/provider-failed` when a provider cannot open |
| `stop(agentId, meetingId)` | Ends the provider streams, waits for their final segments, appends `meeting/stop`; refuses a stale id with `meeting/unavailable` |
| `follow(agentId)` | A snapshot frame, then `partial` and `state` frames; every frame carries a monotone `sequence` |
| `enrollVoice(request)` | Enrolls (or replaces) the harness user's reference voice with a registered voiceprint provider; refuses with `meeting/voice-not-enrolled` when no voiceprint provider is mounted or registered under the requested id |
| `voiceprintStatus()` | Returns whether the Chinese, English, and older shared samples are saved. Embeddings stay on the Host. |
| `voiceEnrolled()` | Whether `enrollVoice` has succeeded at least once on this deployment |
| `createMeetingDirectory()` | Creates a new meeting directory under `meetingsRoot`, named by Host-local date and time (`2026-09-28-1405`, then `-2`, `-3`, … when taken), and returns its absolute path |
| `deleteMeeting(sessionId)` | Moves a finished meeting's directory and recordings to `<meetingsRoot>/.trash/<sessionId>`. Refuses a Session that is recording, re-transcribing or running, that shares its directory, or whose directory is not directly under `meetingsRoot`. The Session log moves at once when no Agent holds it, otherwise at the next Host start |
| `deletedMeetings()` | Returns the Session ids in the trash, which the meeting list hides |
| `recordings(agentId)` | The Session's saved recordings, oldest first, each with its start time, duration, and size |
| `listVocabulary()` / `saveVocabularyTerm(request)` / `deleteVocabularyTerm(term)` | Read and edit the meeting vocabulary; a saved term keeps the given spelling and status |

### Audio uplink

Only one start may connect providers per Session. A failed channel aborts its connecting siblings; Session disposal waits for startup cleanup. Concurrent stops share one completion, and a provider failure during flushing records an error stop rather than leaving the meeting stopping.

The browser opens `wss://<origin>/api/meeting.audio?sessionId=&meetingId=&source=mic|others` after the trust fence and cookie authentication that guard `/api`, then sends binary PCM16 frames. A socket for a meeting that is not recording, for a channel the meeting did not enable, or with a malformed address is closed with 1008 before any byte reaches a provider; a text frame closes with 1003; a frame over `maxFrameBytes` closes with 1009; stopping the meeting closes every socket with 1000.

### Meeting directories and recordings

A new meeting Session runs in its own directory from `createMeetingDirectory()`, so files the model writes during a meeting stay out of code workspaces. While a meeting records with `recordAudio` on, each channel appends raw PCM16 to a hidden part file, placed at the time its first frame arrived. Stopping mixes the channels into one mono 16 kHz 16-bit WAV named `<YYYY-MM-DD-HHmmss>-<meetingId>.wav` before `meeting/stop` is logged; a failed save is logged as that stop's `error` and never blocks the stop. A Session whose working directory is a meeting directory keeps its recordings in `recordings/` there; any other Session keeps them in `<meetingsRoot>/other/<sessionId>/recordings/`. `<meetingsRoot>/.sessions/<sessionId>.path` records where each Session's recordings live.

Recording downloads honour single byte ranges, so a media element can seek; `disposition=inline` omits the attachment header for in-page playback.

`GET` or `HEAD` `/api/meeting.recording?sessionId=&meetingId=` serves one recording as an `audio/wav` attachment behind the same trust fence and cookie as `/api`. It answers 400 for a malformed id and 404 when no finished recording exists, without echoing Host paths.

### Speakers and events

The microphone channel is `me`, unless the meeting started with `headphonesDetected: false`; then each final mic segment is compared with the enrolled voice and labelled `me` or `other`. The other-participant channel opens with diarization and maps each vendor label to `S1`, `S2`, … in order of first appearance; a vendor that returns no label yields `S1`. Each final segment is appended as `meeting/segment`; partials reach followers only. A Session disposed mid-meeting logs `meeting/stop` with reason `session-closed`; a provider failure logs reason `error` with the message. A `meeting/start` left without a stop by a Host that died is closed the next time a meeting starts, after mixing whatever audio that recording left on disk.

<a id="correction-and-vocabulary"></a>
### Correction and vocabulary

While a meeting records, every `correction.intervalMs` the stretch that window re-transcriptions have already replaced is sent to the correction model together with the live stream's version of the same stretch, a memo of at most 80 words carried from the previous pass, the last four corrected lines, and the stored vocabulary. The answer keeps every displayed line's timing and speaker and is logged as `meeting/corrected`; the request is logged first as `meeting/correct-request`, and a failure as `meeting/correct-failed`, which leaves the stretch for the next pass. At stop the rest is corrected once; a manual whole-recording re-transcription is followed by one correction of the whole meeting, comparing it with the transcript it replaced.

Each pass also proposes terms with their misrecognitions. The vocabulary, a `meeting_vocabulary` storage domain shared by all Sessions, keeps them as candidates until they recur in `correction.confirmAfterMeetings` meetings, the model is highly certain, or the user confirms them. A new speech stream or full-recording re-transcription reads the current confirmed terms. Manual terms are eligible in any script or casing. Automatically confirmed terms qualify as speech hints when they contain a capital letter, a digit, or several words. Recognition hint changes sent during a meeting are logged as `meeting/vocabulary`. Misrecognitions of name-like terms learned with high certainty can also be replaced in earlier lines of the same meeting in a `meeting/corrected` event marked `backfill`.

<a id="private-meeting-assistance"></a>
### Private meeting assistance

Observe mode refreshes the Session's background Note every five minutes during a recording or while Assist is open. Completed Chat turns also request a refresh while recording or while the meeting has an assistant viewer. Instant mode pauses automatic Note updates while keeping the transcript current for question tracking. Manual save and regeneration remain available in either mode. Saving cancels pending inference, and subsequent answers capture the new Note version. Returning to Observe resumes updates. When a recording ends in Observe, the assistant requests a final refresh.

An explicit save pins the Note: Observe's automatic five-minute and turn-completion refreshes skip a pinned Note rather than overwriting the user's edit. An explicit refresh invokes the model even without new source text and unpins its successful result, so Observe's automatic refresh resumes updating the Note again until the next save.

The assistant groups adjacent final segments by speaker and channel, retains twelve recent turns by default, and uses the final text for inference. In Instant mode, question tracking uses turns by other participants and runs across meeting views. Auxiliary requests use the independent Assist model and reasoning selection first, followed by `meeting-assistant.defaultModel` if configured. With neither set, Instant uses DeepSeek-V4.1-Flash through an available DeepSeek route and Observe follows Chat. Changing the Assist selection writes `meeting-assistant/model`, never `model/selection` or the global Chat default; null restores the assistance default. The Assist page exposes this selection separately from the composer. A running request keeps its captured route; subsequent requests read the new selection. The model first returns `wait`, `silent`, or a question; a separate streaming request answers a new question using the frozen Note and recent actual speech. Answers contain one or two short first-person sentences the user can say directly to the caller, without coaching or explanation, and follow the latest other speaker’s Chinese or English language. Material question changes cancel older answers. The recording owns inference until the assistant settles its final speech, and the application stays free to switch views.

The Host records committed Notes, mode changes, settled private answers, and exact model-request inputs with the selected reasoning effort separately from transcript events. Browser viewers share one authoritative follow stream. The [assistant runtime](src/assistant-runtime.ts) owns cancellation and frozen versions; the [model adapter](src/assistant-llm.ts) owns request validation and timeouts.

The optional settings section accepts a provider, model, and reasoning effort without changing normal Chat behavior:

```yaml
meeting-assistant:
  defaultModel:
    provider: xai
    model: grok-4.3
    reasoningEffort: off
```

The named provider must already be configured. The default is a preference, not a model lock; each meeting can override it or return to it.

### Client half

The Host's terminal follow frame settles the client's stopping phase even if the unary stop response is delayed. Later non-terminal frames cannot reopen the same stopped meeting; frames for the previous meeting are ignored while a new start is pending.

`ctx.meetings.view(sessionId)` returns the Session's `MeetingView`: an observable state (`phase`, `connected`, `environment`, `info`, `partials`, `uplinks`, `error`, `issue`), `mount()` for the reconnecting follow stream, `loadEnvironment()`, `start(request)`, `stop()`, `send(source, pcm16)`, and `reconnect()`. `start` opens one `AudioUplinkSocket` per enabled source and reopens a socket the Host dropped while the meeting still records; frames sent while a socket is closed or backed up are dropped so audio stays real-time.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation internals — click to expand</summary>

### Source map

| File | Role |
|---|---|
| [`src/index.ts`](src/index.ts) | `MeetingController`: Remote methods, owner state per Session, provider pumps, speaker labels, stop reasons |
| [`src/types.ts`](src/types.ts) | Meeting identities, frames, projection types, and the `SessionEventMap` merge |
| [`src/audio-uplink.ts`](src/audio-uplink.ts) | The ws server behind `/api/meeting.audio` and its close codes |
| [`src/recorder.ts`](src/recorder.ts) | Meeting directories, per-channel part files, the WAV mix, and the per-Session recordings index |
| [`src/projection.ts`](src/projection.ts) | The `meeting` projection fold and the transcript renderer |
| [`src/correction.ts`](src/correction.ts) | The correction request text and the parsing of its answer |
| [`src/correction-runner.ts`](src/correction-runner.ts) | Correction passes, backfill, and the vocabulary store |
| [`src/vocabulary.ts`](src/vocabulary.ts) | The vocabulary domain, learning and confirmation rules |
| [`src/client/model.ts`](src/client/model.ts) | `MeetingView`: follow stream consumption and uplink lifecycle |
| [`src/client/uplink.ts`](src/client/uplink.ts) | `AudioUplinkSocket` and the uplink URL |
| — | No runtime invariant companion is published; the log is the single source the projection and the context derive from. |

### Lifecycle

`start` validates the request, resolves the provider, reconciles a dangling logged meeting, opens every enabled stream before appending `meeting/start`, then starts one pump per stream. A pump delivers partials to followers and finals to the log; its failure stops the meeting with reason `error` and aborts the sibling stream. `stop` for a user request ends streams and awaits the pumps so late finals are recorded; other reasons abort the streams. Followers receive a snapshot on attachment and every later frame in `sequence` order; a follower whose queue exceeds `maxBufferedBytes` is failed and reconnects from a fresh snapshot.

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [Meeting subsystem](../../../docs/subsystems/meeting.md) — the family overview and the logged events.
- [dsh-asr](../../asr/asr/README.md) — the provider seam.
- [dsh-client-ui-meeting](../../client/ui-meeting/README.md) — the browser surface that drives this controller.
- [Persistence change record](../../../docs/persistence-changes/2026-09-21-meeting-events.md) — the acknowledgement of the three events.

-----

<a id="model-experience"></a>
## Model Experience

### Meeting transcript context

#### What the model sees

The `meeting:transcript` runtime context renders, for every meeting of the Session that recorded at least one segment, a heading with the meeting's ordinal in the Session, provider label, and status, then one line per segment ordered by channel offset: `[h:mm:ss] <speaker>: <text>`, with `me` for the user and `S1`, `S2`, … for other participants. The context is empty until a segment exists.

##### Verbatim text for this field, when needed

```markdown
## Meeting transcript
Live transcript of the meetings recorded in this session. `me` is the user; `S1`, `S2`, … are other participants.
```

#### Token effect

Capped: the rendered text is trimmed from the front to `contextMaxChars` characters and a `[earlier transcript omitted]` marker records the cut.

#### KV Cache effect

Replacing: the context is re-sent whenever a new segment lands, so a request made during a live meeting invalidates the prefix after the context's position; between segments the text is stable and reuse is preserved.

### Transcript correction

#### What the model sees

The correction model receives the pinned `CORRECTION_SYSTEM` prompt and one user message with `MEMO`, `VOCABULARY`, `TAIL`, numbered `LINES`, and `ALTERNATIVE`; it answers one numbered line per input line, then `UPDATE:` with a memo and proposed terms. Both are logged verbatim in `meeting/correct-request`.

#### Token effect

Bounded per pass: about ten minutes of speech in both versions plus the vocabulary (at most `correction.maxPromptTerms` terms), roughly 4–6k input tokens; output is capped at `correction.maxOutputTokens`, most of it reasoning at `low` effort (about 14k measured for ten minutes).

#### KV Cache effect

None for the conversation: correction requests are separate from the Session's model requests and share only the fixed system prompt between passes.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- **Two provider streams per meeting** — the microphone and other-participant channels are transcribed separately, doubling stream hours; a mixed single stream with energy-based attribution is not offered.
- **Recording alignment** — channels are aligned by their first frame's arrival time. Frames the browser drops under backpressure or during an uplink reconnect are not replaced with silence, so a channel can drift earlier after a drop. One WAV holds at most about 37 hours.
- **Existing meetings keep their directory** — a Session's working directory is fixed at creation, so meetings created before meeting directories existed stay in their original workspace; their recordings go to `<meetingsRoot>/other/`.
- **Bounded background** — summaries use recent Chat text and final speech, not a file index. Uploaded files must first be discussed or summarized in Chat; their bytes are not automatically retrieved. The source window is bounded, so review the Note before locking it.
- **Identity and latency** — mic voice verification judges each final segment as a whole, so overlapping speech is attributed to one side. Two sequential model requests add latency; real provider timing and desktop meeting quality require manual acceptance.
- **Live state is Host-memory** — a Host restart ends a meeting without a `meeting/stop`; the next start reconciles it as `session-closed`.
- **Settings are per browser** — the provider and language chosen in the panel are not persisted; the deployment defaults come from configuration.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

The browser cannot switch the conversation to the meeting view from the sidebar; users pick the view tab. A view-selection verb on `uiConversation` would remove that click.

</details>
