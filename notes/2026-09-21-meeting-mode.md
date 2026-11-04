# Agent Note: Meeting mode

Status: implemented

English | [中文](2026-09-21-meeting-mode.zh.md)

## Problem

Users want to transcribe a live meeting inside a Session with speaker labels, keep the transcript so the model can summarize it later, and choose between cloud speech-to-text vendors. The existing voice input (an external plugin) transcribes microphone segments into the composer; it has no streaming, no speaker separation, and no durable record.

## Decision

Streaming speech-to-text is a capability seam. [`dsh-asr`](../../../../packages/asr/asr/README.md) owns `ctx.asr`, the stream contract (16 kHz PCM16 in, partial and final segments with vendor speaker labels out), the shared WebSocket transport, and per-open key resolution. Each vendor is one package registering an `AsrProvider`; four ship: AssemblyAI, xAI, Speechmatics, and Soniox.

[`dsh-api-meeting-controller`](../../../../packages/api/meeting-controller/README.md) is the consumer. A meeting transcribes each enabled audio channel through its own provider stream: the microphone without diarization, always labelled `me`; other participants with the vendor's diarization, relabelled `S1`, `S2`, … by first appearance. Every final segment is appended as `meeting/segment`, folded by the `meeting` projection, and rendered into the `meeting:transcript` runtime context, so the model reads exactly what the log holds.

Audio reaches the Host over a dedicated WebSocket at `/api/meeting.audio`, guarded by the same trust fence and cookie authentication as `/api`. The Host accepts binary frames only for a meeting that is recording and a channel it enabled; every other socket is closed with 1008 before a byte reaches a provider. This is a security invariant, not a configuration field.

[`dsh-client-ui-meeting`](../../../../packages/client/ui-meeting/README.md) captures audio in the browser (`getUserMedia` for microphones and input devices, `getDisplayMedia` for a shared tab or screen), cuts 100 ms frames in an AudioWorklet, and renders the transcript from the log as a conversation view.

## Alternatives considered

**One mixed stream with energy-based attribution.** Cheaper (one stream) but the "me" label would rest on a heuristic comparing microphone energy with the mix; two streams make attribution deterministic. A mixed mode remains possible as a later configuration.

**Audio over the Remote stream mux.** The mux refuses binary frames and carries only host-to-client streams, so audio would need base64 unary calls per frame. A dedicated upgrade route keeps frames binary and lets the Host refuse them before any decoding.

**Provider keys in configuration.** Keys belong to the credentials domain; providers name an environment-variable reference and resolve it at every open, and the meeting panel writes keys through the existing credentials Remote.

**Transcript as a client-only projection.** The model must be able to read the transcript, so segments are Session events; the browser view folds the same events rather than a separate store.

## Consequences

A vendor package is its protocol only: URL or configuration frame, frame decoding, and segment mapping. Adding a local subprocess provider means implementing `AsrStream` without the WebSocket helper.

A meeting costs two provider stream-hours when both channels are enabled. A Host restart ends a live meeting without a `meeting/stop`; the next start closes it as `session-closed`.

Recordings, notes, a dedicated meeting workspace, automatic summaries, and Electron capture handlers are deferred; the web client in a Chrome-class browser is the supported runtime.

The model-visible transcript carries meeting ordinals and channel offsets, never meeting ids or wall-clock times, so the `meeting-transcript` headless snapshot replays byte-for-byte; the SDK profiles do not compose the meeting plugin, so their projections are unchanged.
