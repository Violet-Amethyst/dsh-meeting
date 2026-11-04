---
description: "The local speaker-verification seam: the provider registry ctx.voiceprint, the enroll/match contract every provider serves, and the durable domain that stores the enrolled profile."
kind: "package-reference"
---

# @deepseek-ai/dsh-voiceprint

English | [中文](README.zh.md)

## Summary

`dsh-voiceprint` is the Service Definition of local speaker verification: telling one enrolled speaker apart from everyone else on a single mixed audio channel. A provider package registers a `VoiceprintProvider` on `ctx.voiceprint`; a consumer enrolls one reference clip of the harness's own user, then matches later clips against the stored embedding. The package also declares the durable domain the enrolled embedding lives in, so a consumer does not invent its own storage shape.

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
- name: '@deepseek-ai/dsh-voiceprint'
- name: '@deepseek-ai/dsh-voiceprint-camplusplus'
```

### Registry

`ctx.voiceprint.register(provider)` returns a disposer and rides the registering fiber; a duplicate id throws. `ctx.voiceprint.get(id)` throws naming the available ids when nothing carries the id. `ctx.voiceprint.list()` describes providers for pickers: `id` and `label`.

### Enroll/match contract

`provider.enroll(clip)` derives a reusable embedding from a clean, single-speaker reference clip; `provider.match(profile, clip)` compares a candidate clip against a previously enrolled embedding and returns `{ isMatch, score }`. Both operate on one short clip at a time — this seam has no streaming contract of its own; a consumer that needs to verify a live stream slices bounded windows of PCM16 and calls `match` per window. A clip is mono 16 kHz signed 16-bit little-endian PCM, the same `AsrAudioFormat` the `dsh-asr` seam uses, so a consumer already capturing audio for transcription reuses the same buffer.

### Durable profile

`voiceprintDomainSpec` (opened through `ctx.storageDomain.open`) declares one `profile` table holding a single record at the `VOICEPRINT_SELF_KEY` ('self') slot — this seam enrolls exactly one speaker, the harness's own user, not an open set of identified people. The stored record is `{ providerId, embedding, enrolledAt }`; `embedding` is the provider's own opaque, JSON-safe vector.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation internals — click to expand</summary>

### Source map

| File | Role |
|---|---|
| [`src/index.ts`](src/index.ts) | `VoiceprintRegistry` (`ctx.voiceprint`), `voiceprintProviderId`, and the re-exports |
| [`src/types.ts`](src/types.ts) | Provider, clip, embedding, and match-result types (client-safe) |
| [`src/spec.ts`](src/spec.ts) | `voiceprintDomainSpec`, the durable profile record schema, `VOICEPRINT_SELF_KEY` |
| — | No runtime invariant companion is published; the registry owns one map whose only relation is uniqueness of ids, enforced at registration. |

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [asr package map](../README.md) — the sibling speech-to-text seam this package is designed to complement.
- [Capability seams](../../../docs/capability-seams.md) — the Service Definition / Provider / Consumer roles.

-----

<a id="model-experience"></a>
## Model Experience

None, as the seam compares audio embeddings and never touches a model request; a consumer owns any model-facing rendering of the match result (for example, a `meeting/segment` speaker label).

#### KV Cache effect

Nothing here enters a model request, so provider cache reuse is unaffected.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- **No provider ships in this package** — `dsh-voiceprint` is the Service Definition only; a provider package (for example one running CAM++ over ONNX) registers on the seam separately.
- **One enrolled speaker per domain** — the profile table has a single `self` slot; a consumer that needs to distinguish several enrolled people, not just "me vs. everyone else," needs a different domain shape.
- **No streaming contract** — `match` takes one bounded clip; a consumer verifying a live stream owns its own windowing and buffering.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

The profile domain lives in this package rather than the consumer (`meeting-controller`) because it is the seam's own durable state — any consumer, not just Meeting Mode, enrolling or reading the same "self" voiceprint should read the same record.

</details>
