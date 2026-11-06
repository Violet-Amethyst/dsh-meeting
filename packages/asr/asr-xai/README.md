---
description: "xAI Grok Voice Transcribe provider for ctx.asr: the /v1/stt WebSocket, utterance-final segments with speaker ids, and the query-string configuration a deployment can change."
kind: "package-reference"
---

# @deepseek-ai/dsh-asr-xai

English | [中文](README.zh.md)

## Summary

`dsh-asr-xai` registers xAI's speech-to-text WebSocket as the `xai` provider. Choose it for English meetings where accuracy matters most; diarization is included at no extra cost. Chinese is not among the languages xAI documents, so a Chinese-heavy meeting should pick another provider.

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

Mount the provider after the seam; it registers as `xai` and appears in the meeting panel's provider picker. Store the key with `XAI_API_KEY` through the credentials service (the meeting panel writes it) or export it in the launching environment; an open without a usable key fails naming the reference.

```yaml
- name: '@deepseek-ai/dsh-asr'
- name: '@deepseek-ai/dsh-asr-xai'
```

### Configuration

| Field | Default | Meaning |
|---|---|---|
| `apiKeyEnv` | `XAI_API_KEY` | Environment-variable name of the API key, resolved at every open through the credentials seam |
| `endpoint` | `wss://api.x.ai/v1/stt` | Speech-to-text WebSocket |
| `model` | `grok-voice-transcribe-2.0` | `model` query value |
| `endpointingMs` | `400` | Silence in milliseconds before an utterance is final |
| `connectTimeoutMs` | `10000` | Milliseconds allowed from connect until `transcript.created` |
| `endTimeoutMs` | `5000` | Milliseconds allowed after `audio.done` for `transcript.done` |
| `managementKeyEnv` | *(unset)* | Environment-variable name of xAI's separate Management API key; unset disables the balance capability |
| `teamId` | *(unset)* | xAI team id the Management API's balance endpoint is scoped to; required alongside `managementKeyEnv` |

The generated [configuration catalog](../../../docs/config-catalog.md#deepseek-aidsh-asr-xai) is the exhaustive source for every accepted field and its JSDoc.

The meeting vocabulary reaches xAI as repeated `keyterm` values on the stream URL and the file form, up to the vendor's 100 terms. xAI documents no way to change them mid-stream, so terms learned during a meeting apply from the next stream.

### Account balance

Setting both `managementKeyEnv` and `teamId` gives the provider an optional `getBalance()` method (part of `AsrProvider` in [dsh-asr](../asr/README.md)) that fetches xAI's prepaid balance through the Management API's `GET /v1/billing/teams/{team_id}/prepaid/balance` — a separate credential from the streaming `apiKeyEnv`. Leaving either field unset makes `getBalance()` resolve `null` rather than reject, so a consumer can call it unconditionally to learn whether the capability is configured. Setting exactly one of the two fields fails plugin load with an explicit error.

The vendor endpoint is a purchase/spend ledger, not a direct balance field: it returns `total.val`, USD cents as a string, negative while unspent prepaid credit remains (`PURCHASE`/`AUTO_PURCHASE` topups record negative amounts, `SPEND` records positive ones). `getBalance()` inverts it (`amount = -total.val / 100`) so a positive result means remaining credit and a negative result means spend has exceeded purchases — verified against a live account.

### Failures

A missing key rejects `open` with `AsrCredentialError`; a refused connection, a readiness timeout, a vendor error frame, or an unexpected close surfaces as `AsrTransportError` with the vendor's code and reason. The meeting controller reports both to the browser and ends the meeting with reason `error`.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation internals — click to expand</summary>

### Protocol

The API key travels as a bearer token; the query carries `encoding=pcm`, `sample_rate=16000`, `interim_results=true`, `endpointing`, `diarize` from the open request, and `language` when one is requested. `transcript.created` marks readiness. A `transcript.partial` event is a partial until `speech_final` is true, which carries the complete stitched utterance and becomes the final segment, split by word speaker when several voices share it; chunk-final events (`is_final` without `speech_final`) stay partial so no text is recorded twice. `audio.done` ends the stream and `transcript.done` finishes it; times arrive in seconds and are converted to milliseconds.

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

- **No documented Chinese support** — the vendor lists 25 languages without Chinese; the provider passes any requested language through and leaves the outcome to the vendor.
- **Utterance-level finals** — text is recorded only when the vendor closes an utterance, so `endpointingMs` trades latency against fragmentation.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

`tests/xai.e2e.ts` streams the shared six-second fixture to the real endpoint and self-skips without `XAI_API_KEY`; run it after any protocol change.

</details>
