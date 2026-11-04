---
description: "The local CAM++ speaker-verification provider: 3D-Speaker's embedding model, run in-process through sherpa-onnx-node, with one-time model download and caching."
kind: "package-reference"
---

# @deepseek-ai/dsh-voiceprint-camplusplus

English | [中文](README.zh.md)

## Summary

`dsh-voiceprint-camplusplus` registers a `VoiceprintProvider` on `ctx.voiceprint` backed by 3D-Speaker's CAM++ speaker-embedding model (Apache-2.0), run entirely on-device through the native `sherpa-onnx-node` addon — no audio ever leaves the machine. The `.onnx` weights are downloaded once from the `k2-fsa/sherpa-onnx` project's own GitHub release and cached under the harness home; every later enroll or match reuses the cached file and the loaded extractor.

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

Mount alongside the seam:

```yaml
- name: '@deepseek-ai/dsh-voiceprint'
- name: '@deepseek-ai/dsh-voiceprint-camplusplus'
```

### Config

| Field | Default | Meaning |
|---|---|---|
| `modelPath` | `''` | Local `.onnx` override; empty means "download once to the cache and reuse it". |
| `modelUrl` | the `zh_en_16k-common_advanced` CAM++ asset from `k2-fsa/sherpa-onnx`'s `speaker-recongition-models` release | Source for the one-time download when `modelPath` is empty. |
| `numThreads` | `1` | ONNX Runtime CPU threads. |
| `matchThreshold` | `0.6` | Cosine-similarity floor `match` treats as the same speaker (sherpa-onnx's own speaker-identification example uses this value). |

### Behavior

`enroll`/`match` resolve the model lazily on the first call — downloading and caching it if `modelPath` is unset — and share one loaded extractor after that. A failed download or a platform without a matching prebuilt native binary surfaces as a rejection from that first `enroll`/`match` call, not at plugin load; a rejection is not cached, so a later call retries. `enroll` returns a plain, JSON-safe `number[]` embedding fit for the seam's durable profile record; `match` compares a candidate clip's embedding against a previously enrolled one by cosine similarity.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation internals — click to expand</summary>

### Source map

| File | Role |
|---|---|
| [`src/index.ts`](src/index.ts) | Plugin (`name`/`inject`/`Config`/`apply`), `createCamPlusPlusProvider` |
| [`src/provider.ts`](src/provider.ts) | `CamPlusPlusProvider`: lazy extractor load, PCM16→float conversion, enroll/match orchestration |
| [`src/model-cache.ts`](src/model-cache.ts) | One-time model download and cache under the harness home |
| [`src/similarity.ts`](src/similarity.ts) | Cosine similarity, independent of the native addon |
| [`src/sherpa.ts`](src/sherpa.ts) | Caller-relative lazy `require` of the native `sherpa-onnx-node` addon |
| [`src/sherpa-onnx-node.d.ts`](src/sherpa-onnx-node.d.ts) | Ambient types for the subset of `sherpa-onnx-node`'s untyped API this package calls |
| — | No runtime invariant companion is published; this package holds no owned cross-observation relation of its own. |

### Feature extraction

`sherpa-onnx-node` computes the Kaldi-style 80-dim log-mel Fbank features CAM++ expects internally, from raw `[-1, 1]` float PCM — this package never hand-rolls feature extraction. That choice is deliberate: no plain JavaScript/TypeScript library on npm reproduces Kaldi's exact Povey-window and `snip-edges` conventions, and a naive mel-spectrogram implementation would silently produce embeddings the model was never trained to compare.

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [`voiceprint/`](../voiceprint/README.md) — the seam this package registers on.
- [Capability seams](../../../docs/capability-seams.md) — the Service Definition / Provider / Consumer roles.

-----

<a id="model-experience"></a>
## Model Experience

None, as this package compares audio embeddings and never touches a model request.

#### KV Cache effect

Nothing here enters a model request, so provider cache reuse is unaffected.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- **First runtime model download in the repository** — every other package resolves its dependencies through the pnpm lockfile; this one fetches a ~27 MB binary artifact on first use. There is no repository-wide download/cache convention yet to point at instead.
- **Real inference is e2e-only** — `tests/camplusplus.e2e.ts` downloads the real weights and loads the real native addon against a real speech fixture; the unit suite mocks both, so a change that silently breaks real recognition (for example a wrong sample-rate assumption) only surfaces by opting into `DSH_VOICEPRINT_E2E=1`, not by `pnpm run test`.
- **CPU only** — `sherpa-onnx-node`'s embedding extractor here is configured for CPU inference; no GPU provider option is exposed.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

`CamPlusPlusProvider` takes `resolveModelPath` and `createExtractor` as injected functions rather than calling the model-cache and `sherpa-onnx-node` modules directly, specifically so the unit suite can exercise its lazy-load, failure-retry, and threshold logic with fakes — `sherpa-onnx-node` loads through Node's own `require` (via `createLazyRequire`), which Vitest's `vi.mock` cannot intercept, so mocking it at that boundary would risk loading the real native addon against fixture bytes it cannot parse.

</details>
