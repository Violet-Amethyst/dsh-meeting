---
description: "Meeting mode in the web client: the right-sidebar recording panel, browser audio capture through getUserMedia and getDisplayMedia, the conversation's live transcript view, and provider key storage."
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-meeting

English | [中文](README.zh.md)

## Summary

`dsh-client-ui-meeting` adds Meeting mode to the web client. The right sidebar's guide gains a Meeting mode entry whose tab chooses audio sources, provider, and language, stores provider keys, and starts or stops the recording; the conversation gains a Meeting view that renders every recorded meeting with speaker-coloured rows and the live partial line. Audio is captured in the browser and sent to the Host only while a meeting records.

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

Mount the plugin beside the sidebar, conversation, and meeting-controller packages; it registers the `meeting` tab type and the `meeting` conversation view.

### Recording a meeting

Picking **Meeting mode** in an existing meeting Session reopens its recording panel, including before any recording or chat message. From an ordinary workspace Session, the entry creates a separate meeting Session with a date-and-time title (for example, **Meeting 9/28 14:05**) and a dedicated directory under the Host's meetings root. The chat composer displays that directory and accepts text and image attachments without selecting a code workspace. Capture requires **Start meeting**. Before any recording, the Meetings classification persists only in this browser or desktop WebView.

Open the right sidebar and pick **Meeting mode**. Choose the sources: **My microphone** (optionally a specific input device) and **Other participants**, captured either from a shared tab or screen — pick "Share audio" in the browser's share dialog — or from an input device such as a virtual audio cable that carries a meeting application's output. Choose the provider and language, then **Start meeting**. Capture starts first, so a dismissed permission prompt never leaves a provider stream running; the panel then shows the recording status, the segment count, each channel's uplink state and level, and the current partial text. **End meeting** stops capture, ends the provider streams, and records the stop.

While recording, selecting another input replaces only that source's capture after permission succeeds. The old capture remains active if replacement fails. A display share retains its video track until capture stops, so the browser's Stop sharing control remains available; ending that share does not stop microphone capture.

### Keys

The **API keys** section lists every registered provider with whether its key is configured. Pasting a key and pressing **Save** stores it through the credentials domain under the provider's environment-variable name; the value never comes back to the browser.

### Voice verification

**I am wearing headphones** is checked by default, meaning the microphone channel is trusted outright — appropriate when a headset keeps other participants' audio out of the mic. Unchecking it reveals **Voice verification**: **Record my voice** captures about 12 seconds of the user reading a short English and Chinese passage and enrolls it through the local voiceprint provider, so each mic-channel segment is checked against it during recording rather than logged unconditionally as the user. The control appears only when a voiceprint provider is mounted; deployments without one keep today's unconditional mic-channel trust.

### Recordings

The **Recordings** section lists the Session's saved recordings with start time, duration, and size, and reloads when a meeting stops. **Download** checks that the file exists, then saves it as one WAV mixing both channels; a missing file shows an error instead of opening an error page. Meetings recorded before audio saving existed have no file to download.

### Reading the transcript

Meeting Sessions offer **Chat | Assist | Meeting | Trajectory**. Chat remains user-driven. Assist displays final meeting speech on the left, with blue bubbles for the user and neutral bubbles for other speakers, and streamed first-person replies ready to say aloud on the right. Replies follow the latest other speaker’s Chinese or English. The compact Assist toolbar groups smaller mode, model, and reasoning controls; each menu opens below its trigger. Model and reasoning select an independent auxiliary model for this meeting, including configured xAI models. Default restores the Host’s assistance preference. The composer menu continues to select the normal Chat model; either selection can change without changing the other, and auxiliary preferences survive reloads. Observe permits periodic background updates; Instant pauses automatic background updates and permits answers to incoming other-participant questions. Leaving Assist stops inference, not recording. The draggable circular Background Note button stays available across tabs; open it to review, edit, save, or regenerate the shared background in either mode. The panel opens beside the button, toward the larger free area of the window, and moves with it when the button is dragged. Saving an edited background pins it against Observe’s automatic refresh until an explicit refresh or a later save. The Note button also closes the panel. The text fills the panel, either lower corner can resize it, and the colored Save button remains visible while the text scrolls. The Host owns Note persistence; closing the panel does not clear its contents.

The **Meeting** view tab of the conversation shows each meeting with its provider, start time, and status, then transcript rows ordered by channel offset, merging consecutive segments of one speaker within two seconds; `me` rows are the user's microphone. While a meeting records, its partial lines follow the rows. The transcript is rebuilt from the Session log, so it survives reloads and Host restarts.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation internals — click to expand</summary>

### Source map

| File | Role |
|---|---|
| [`src/client/index.ts`](src/client/index.ts) | Plugin entry: copy, Definitions, the view entry, the tab type, and the injected faces |
| [`src/client/MeetingTab.tsx`](src/client/MeetingTab.tsx) | The sidebar panel: sources, provider, keys, voice enrollment, start/stop, live status |
| [`src/client/MeetingView.tsx`](src/client/MeetingView.tsx) | The conversation view: rows per meeting, partial lines, clock formatting |
| [`src/client/audio-capture.ts`](src/client/audio-capture.ts) | `getUserMedia`/`getDisplayMedia` capture into a 16 kHz `AudioContext` and the worklet |
| [`src/client/pcm-worklet.ts`](src/client/pcm-worklet.ts) | AudioWorklet body cutting 100 ms PCM16 frames, shipped as a Blob URL |
| [`src/client/meeting-definitions.ts`](src/client/meeting-definitions.ts) | The `meeting` Definition folding `meeting/*` events and the target builder |
| [`src/client/meeting-contract.ts`](src/client/meeting-contract.ts) | Transcript snapshot types and the `ConversationViewSnapshotMap` merge |
| — | No runtime invariant companion is published; the browser holds no relation of its own beyond the model it mirrors. |

### Capture

Each source gets its own `AudioContext({ sampleRate: 16000 })`, so the browser resamples the track; the worklet folds the first channel into 1600-sample frames and posts each as a transferred buffer that the meeting model forwards to its uplink. A silent gain node keeps the graph running without audible output. A track the browser ends — the user stopped sharing or unplugged the device — stops that capture and reports it in the panel.

When a desktop host supplies `dshDesktopAudio`, the default microphone and display source use its audio-only PCM bridge instead of WebView media APIs. Explicit input device ids still use browser capture. Native permission failure is reported without falling back to a different source. The bridge owns device release; this package retains the same meeting uplink and ASR lifecycle. The native adapter's automated tests use synthetic input; real macOS permissions and dual-source transcription require desktop acceptance testing.

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [Meeting subsystem](../../../docs/subsystems/meeting.md) — the family overview and the logged events.
- [dsh-api-meeting-controller](../../api/meeting-controller/README.md) — the Host controller and the client model this package drives.
- [Right Sidebar](../ui-sidebar-right/README.md) — the tab type registry.

-----

<a id="model-experience"></a>
## Model Experience

Indirectly, through `dsh-api-meeting-controller`, which owns the transcript context the model reads; this package only captures audio and renders the log.

#### KV Cache effect

No direct invalidation; the named consumer owns the transcript context and its growth.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- **Source availability depends on the host** — without a desktop audio bridge, shared audio requires `getDisplayMedia` and `AudioWorklet`; an input device can carry a meeting application's output. Desktop system capture may include unrelated applications; close those sound sources before starting.
- **No automatic view switch** — starting a meeting does not select the Meeting view; the user picks the tab.
- **Panel choices are not persisted** — provider, language, and devices reset on reload to the deployment defaults.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

Automated browser checks cover Note saving, locking, and reload. Real audio and model latency remain desktop manual-acceptance responsibilities.

</details>
