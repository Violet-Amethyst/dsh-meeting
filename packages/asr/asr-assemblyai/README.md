---
description: "AssemblyAI Universal-3.6 Pro Realtime provider for ctx.asr: streaming v3 WebSocket, speaker labels, and the query-string configuration a deployment can change."
kind: "package-reference"
---

# @deepseek-ai/dsh-asr-assemblyai

English | [中文](README.zh.md)

## Summary

`dsh-asr-assemblyai` registers AssemblyAI's streaming v3 endpoint as the `assemblyai` provider. Choose it for English-first meetings that need live speaker labels for up to ten voices; it supports Chinese and other languages through `language_codes` and handles code-switching natively.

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

Mount the provider after the seam; it registers as `assemblyai` and appears in the meeting panel's provider picker. Store the key with `ASSEMBLYAI_API_KEY` through the credentials service (the meeting panel writes it) or export it in the launching environment; an open without a usable key fails naming the reference.

```yaml
- name: '@deepseek-ai/dsh-asr'
- name: '@deepseek-ai/dsh-asr-assemblyai'
```

### Configuration

| Field | Default | Meaning |
|---|---|---|
| `apiKeyEnv` | `ASSEMBLYAI_API_KEY` | Environment-variable name of the API key, resolved at every open through the credentials seam |
| `endpoint` | `wss://streaming.assemblyai.com/v3/ws` | Streaming v3 WebSocket |
| `speechModel` | `universal-3-6-pro` | `speech_model` query value; the picker label is derived from it |
| `mode` | `max_accuracy` | Latency/accuracy preset: `max_accuracy`, `balanced`, or `min_latency` |
| `connectTimeoutMs` | `10000` | Milliseconds allowed from connect until the vendor's `Begin` |
| `endTimeoutMs` | `5000` | Milliseconds allowed after `Terminate` for the vendor's `Termination` |
| `maxStreamingKeyterms` | `100` | Most request vocabulary terms sent as `keyterms_prompt` to a stream; `UpdateConfiguration` replaces them mid-stream |
| `maxBatchKeyterms` | `1000` | Most request vocabulary terms sent as `keyterms_prompt` with a whole-file request |

The generated [configuration catalog](../../../docs/config-catalog.md#deepseek-aidsh-asr-assemblyai) is the exhaustive source for every accepted field and its JSDoc.

### Failures

A missing key rejects `open` with `AsrCredentialError`; a refused connection, a readiness timeout, a vendor error frame, or an unexpected close surfaces as `AsrTransportError` with the vendor's code and reason. The meeting controller reports both to the browser and ends the meeting with reason `error`.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation internals — click to expand</summary>

### Protocol

The API key travels in the `Authorization` header; everything else is query configuration: `encoding=pcm_s16le`, `sample_rate=16000`, `speaker_labels` from the open request's `diarize`, `session_heartbeat=true`, and `language_codes=["<language>"]` when a language is requested. The vendor's `Begin` frame marks readiness. A `Turn` with `end_of_turn=false` becomes a partial carrying the finalized words so far; a `Turn` with `end_of_turn=true` becomes one final segment from `utterance` (or `transcript`), split by word speaker when one turn spans several voices. `Terminate` ends the stream and `Termination` finishes it.

### Source map

| File | Role |
|---|---|
| [`src/index.ts`](src/index.ts) | Plugin entry: `Config`, key resolution, provider registration |
| [`src/provider.ts`](src/provider.ts) | The provider: request URL or configuration frame, frame decoding, segment mapping |
| — | No runtime invariant companion is published; the provider holds no state beyond one open stream and reports every failure through the seam. |

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [dsh-asr](../asr/README.md) — the seam this provider registers into and the transport it uses.
- [Meeting subsystem](../../../docs/subsystems/meeting.md) — how a meeting opens one stream per audio channel.
- [asr package map](../README.md) — the other providers.

-----

<a id="model-experience"></a>
## Model Experience

Indirectly, through `dsh-api-meeting-controller`, which records this provider's final segments as `meeting/segment` events and renders them into the meeting transcript context.

#### KV Cache effect

No direct invalidation; the named consumer owns the transcript context and its growth.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- **Speaker labels only with `diarize`** — the microphone channel of a meeting opens without labels and is attributed by the consumer.
- **Turn-level finals** — a very long uninterrupted turn is committed only when the vendor ends it; partials keep the screen current in the meantime.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

`tests/assemblyai.e2e.ts` streams the shared six-second fixture to the real endpoint and self-skips without `ASSEMBLYAI_API_KEY`; run it after any protocol change.

</details>
