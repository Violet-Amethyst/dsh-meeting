---
description: "The streaming speech-to-text seam: the provider registry ctx.asr, the segment stream every provider serves, the shared WebSocket transport, and per-open API key resolution."
kind: "package-reference"
---

# @deepseek-ai/dsh-asr

English | [中文](README.zh.md)

## Summary

`dsh-asr` is the Service Definition of streaming speech-to-text. Vendor packages register an `AsrProvider` on `ctx.asr`; a consumer picks a provider by id, opens a stream, writes 16 kHz PCM16 frames, and reads partial and final segments with speaker labels. The package also ships the WebSocket transport and credential resolution the cloud providers share, so a vendor package is only its protocol.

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

Mount the seam before any provider and consumer:

```yaml
- name: '@deepseek-ai/dsh-asr'
- name: '@deepseek-ai/dsh-asr-xai'
```

### Registry

`ctx.asr.register(provider)` returns a disposer and rides the registering fiber; a duplicate id throws. `ctx.asr.get(id)` throws naming the available ids when nothing carries the id. `ctx.asr.list()` describes providers for pickers: `id`, `label`, `fileLabel` for providers that can re-transcribe a finished recording, and the `credentialRef` environment-variable name each provider resolves. An open or whole-file request may carry `vocabulary`, words and phrases to favour; a stream whose vendor can change it mid-session exposes `updateVocabulary`, and a provider without vocabulary support ignores it.

### Stream contract

`provider.open({ language?, diarize, signal })` resolves once the vendor accepts audio; a missing key, a refused connection, or a readiness timeout rejects. The stream's `write(pcm16)` sends one mono 16 kHz signed 16-bit little-endian frame; `end()` tells the vendor no more audio follows and waits for its final results; `segments` yields `{ text, speaker?, startMs, endMs, final }` in vendor order and ends after `end()`, on abort, or with the vendor's failure. A partial is superseded by the next partial or final of the same channel; speaker labels are the vendor's own and are normalized by the consumer.

### Provider support

`openAsrWebSocket(options)` connects Node's global `WebSocket` (undici, so the process proxy policy applies), sends an optional hello frame, forwards binary frames, decodes JSON text frames through the vendor's `AsrWireProtocol`, and turns `ready`, `segment`, `finished`, and `error` facts into the stream. `segmentsBySpeaker(words, final, joiner)` folds word-level results into segments at speaker boundaries. `resolveAsrApiKey(ctx, label, ref)` reads the credentials seam when mounted and the launch environment otherwise, at every open.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation internals — click to expand</summary>

### Source map

| File | Role |
|---|---|
| [`src/index.ts`](src/index.ts) | `AsrRegistry` (`ctx.asr`), `asrProviderId`, and the re-exports |
| [`src/types.ts`](src/types.ts) | Provider, request, stream, and segment types (client-safe) |
| [`src/ws-stream.ts`](src/ws-stream.ts) | WebSocket transport, `AsrSegmentQueue`, `AsrTransportError`, `segmentsBySpeaker` |
| [`src/credential.ts`](src/credential.ts) | Per-open API key resolution and `AsrCredentialError` |
| [`src/config.ts`](src/config.ts) | `asrTimeoutFields`, the timeout schema fields every provider `Config` spreads |
| — | No runtime invariant companion is published; the registry owns one map whose only relation is uniqueness of ids, enforced at registration. |

### Transport lifecycle

The socket opens, the hello frame is sent, and readiness is either immediate (`readyOnOpen`) or the first decoded `ready` fact; `connectTimeoutMs` bounds that wait. Concurrent `end()` calls share one farewell and settlement; writes after the farewell are ignored, and abort settles pending shutdown. A flush timeout or decoder exception closes the socket and fails the segment iterable instead of reporting complete transcription. Failures close the socket with code 1000 — the only code a client may send besides 3000–4999.

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [Meeting subsystem](../../../docs/subsystems/meeting.md) — how the controller consumes this seam.
- [asr package map](../README.md) — the provider packages.
- [Capability seams](../../../docs/capability-seams.md) — the Service Definition / Provider / Consumer roles.

-----

<a id="model-experience"></a>
## Model Experience

None, as the seam transports audio and segments between providers and consumers; the meeting controller owns every model-facing rendering.

#### KV Cache effect

Nothing here enters a model request, so provider cache reuse is unaffected.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- **One audio format** — every provider receives mono 16 kHz PCM16; a consumer with another format resamples before writing.
- **WebSocket only** — the shared transport covers JSON-over-WebSocket vendors; a local subprocess provider implements `AsrStream` itself.
- **No proxy for `ws` clients** — the transport relies on undici's global dispatcher; a vendor SDK that opens its own socket must route through `proxyRouteFor` itself.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

`AsrSegmentQueue` is exported so provider tests and the meeting controller's tests can drive a stream by hand.

</details>
