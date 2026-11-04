---
description: "Package map for the streaming speech-to-text family: the provider seam and the cloud providers that transcribe meeting audio with speaker labels."
kind: "package-group"
---

# asr/ — streaming speech-to-text family

English | [中文](README.zh.md)

## Summary

The `asr/` packages turn live 16 kHz PCM audio into transcript segments with speaker labels through interchangeable cloud providers. Deployments mount the seam and any subset of providers; the meeting controller opens one stream per audio channel and records every final segment into the Session log. Use this family for live transcription with speaker separation, not for file transcription or text-to-speech.

## Table of Contents

- [Packages](#packages)
- [Related documentation](#related-documentation)
- [Dev Note](#dev-note)

-----

<a id="packages"></a>
## Packages

Seven packages play the speech-to-text and local speaker-verification roles; the subsystem page owns the exhaustive vocabulary and contracts.

| Package | Role | ctx key |
|---|---|---|
| [`asr/`](asr/README.md) | Provider registry, the stream contract, shared WebSocket transport, and per-open key resolution | `ctx.asr` |
| [`asr-assemblyai/`](asr-assemblyai/README.md) | AssemblyAI Universal-3.6 Pro Realtime | registers on `ctx.asr` |
| [`asr-xai/`](asr-xai/README.md) | xAI Grok Voice Transcribe | registers on `ctx.asr` |
| [`voiceprint/`](voiceprint/README.md) | Local speaker-verification provider registry and the enroll/match contract | `ctx.voiceprint` |
| [`voiceprint-camplusplus/`](voiceprint-camplusplus/README.md) | CAM++ (3D-Speaker) embedding model, run locally via `sherpa-onnx-node` | registers on `ctx.voiceprint` |

-----

<a id="related-documentation"></a>
## Related documentation

- [Meeting subsystem](../../docs/subsystems/meeting.md) — the seam contract, the meeting controller, the browser surface, and the logged events.
- [dsh-api-meeting-controller](../api/meeting-controller/README.md) — the consumer that opens provider streams for a Session.

<a id="dev-note"></a>
## Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

A local provider (FunASR or SenseVoice through a subprocess) would register on the same seam; the transport helper in `asr/` is WebSocket-specific, so a local provider brings its own stream implementation.

</details>
