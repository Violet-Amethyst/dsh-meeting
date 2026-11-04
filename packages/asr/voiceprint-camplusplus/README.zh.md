---
description: "本地 CAM++ 声纹识别提供方:3D-Speaker 的声纹嵌入模型,通过 sherpa-onnx-node 在进程内运行,首次使用时下载并缓存模型。"
kind: "package-reference"
---

# @deepseek-ai/dsh-voiceprint-camplusplus

[English](README.md) | 中文

## 概述

`dsh-voiceprint-camplusplus` 在 `ctx.voiceprint` 上注册一个由 3D-Speaker 的 CAM++ 声纹嵌入模型(Apache-2.0)驱动的 `VoiceprintProvider`,通过原生的 `sherpa-onnx-node` 插件完全在本机运行——音频不会离开这台机器。`.onnx` 权重文件从 `k2-fsa/sherpa-onnx` 项目自己的 GitHub release 下载一次,缓存在本地驾驶座应用的主目录下;之后每次注册或匹配都复用缓存文件和已加载的提取器。

## 目录

- [使用本包](#use-this-package)
- [理解实现](#understand-the-implementation)
- [延伸阅读](#further-exploration)
- [模型体验](#model-experience)
- [已知限制与待办](#known-limitations-and-deferred-work)
- [开发备注](#dev-note)

-----

<a id="use-this-package"></a>
## 使用本包

与接缝一起挂载:

```yaml
- name: '@deepseek-ai/dsh-voiceprint'
- name: '@deepseek-ai/dsh-voiceprint-camplusplus'
```

### 配置项

| 字段 | 默认值 | 含义 |
|---|---|---|
| `modelPath` | `''` | 本地 `.onnx` 覆盖路径;为空表示"下载一次到缓存并复用"。 |
| `modelUrl` | `k2-fsa/sherpa-onnx` 的 `speaker-recongition-models` release 里的 `zh_en_16k-common_advanced` CAM++ 资源 | `modelPath` 为空时一次性下载的来源。 |
| `numThreads` | `1` | ONNX Runtime 的 CPU 线程数。 |
| `matchThreshold` | `0.6` | `match` 判定为同一说话人的余弦相似度下限(sherpa-onnx 自己的声纹识别示例用的就是这个值)。 |

### 行为

`enroll`/`match` 在第一次调用时惰性解析模型——如果 `modelPath` 未设置就下载并缓存——之后共用同一个已加载的提取器。下载失败,或者平台没有匹配的预编译原生二进制,会在第一次 `enroll`/`match` 调用时以拒绝(reject)的形式暴露出来,而不是在插件加载时;失败不会被缓存,所以下一次调用会重试。`enroll` 返回一个普通的、对 JSON 友好的 `number[]` 声纹向量,适配接缝的持久化记录;`match` 用余弦相似度比较候选音频的声纹向量与之前注册的声纹。

-----

<a id="understand-the-implementation"></a>
## 理解实现

<details>
<summary>实现内部 — 点击展开</summary>

### 源码地图

| 文件 | 角色 |
|---|---|
| [`src/index.ts`](src/index.ts) | 插件(`name`/`inject`/`Config`/`apply`)、`createCamPlusPlusProvider` |
| [`src/provider.ts`](src/provider.ts) | `CamPlusPlusProvider`:惰性加载提取器、PCM16→浮点转换、注册/匹配编排 |
| [`src/model-cache.ts`](src/model-cache.ts) | 在本地驾驶座应用主目录下一次性下载并缓存模型 |
| [`src/similarity.ts`](src/similarity.ts) | 余弦相似度,独立于原生插件 |
| [`src/sherpa.ts`](src/sherpa.ts) | 相对调用方懒加载原生 `sherpa-onnx-node` 插件的 `require` |
| [`src/sherpa-onnx-node.d.ts`](src/sherpa-onnx-node.d.ts) | 本包调用到的那部分 `sherpa-onnx-node` 无类型 API 的环境类型声明 |
| — | 不发布运行时不变量伴侣;本包没有自己拥有的跨观测关系。 |

### 特征提取

`sherpa-onnx-node` 内部会从原始的 `[-1, 1]` 浮点 PCM 计算出 CAM++ 需要的 Kaldi 风格 80 维对数梅尔 Fbank 特征——本包从不自己手写特征提取。这是刻意的选择:npm 上没有任何纯 JavaScript/TypeScript 库能复现 Kaldi 精确的 Povey 窗函数和 `snip-edges` 约定,一个朴素的梅尔频谱实现会悄无声息地产出模型训练时从未见过、无法正确比较的声纹向量。

</details>

-----

<a id="further-exploration"></a>
## 延伸阅读

- [`voiceprint/`](../voiceprint/README.zh.md) — 本包注册的接缝。
- [能力接缝](../../../docs/capability-seams.zh.md) — Service Definition / Provider / Consumer 三种角色。

-----

<a id="model-experience"></a>
## 模型体验

无,因为本包只比对音频声纹,从不接触模型请求。

#### KV Cache 影响

这里没有任何内容进入模型请求,因此提供方缓存复用不受影响。

## 已知限制与待办

<a id="known-limitations-and-deferred-work"></a>

- **仓库里第一个运行时模型下载** — 其他每个包都通过 pnpm lockfile 解析依赖;本包在首次使用时会下载一个约 27 MB 的二进制产物。目前仓库层面还没有可以直接复用的通用下载/缓存约定。
- **真实推理只在 e2e 里验证** — `tests/camplusplus.e2e.ts` 会下载真实权重、加载真实原生插件,跑在一段真实语音样本上;单元测试套件两者都做了 mock,所以某个悄悄破坏真实识别效果的改动(比如采样率假设错了)只有在主动打开 `DSH_VOICEPRINT_E2E=1` 时才会暴露,`pnpm run test` 发现不了。
- **仅支持 CPU** — 这里配置的 `sherpa-onnx-node` 声纹提取器是 CPU 推理;没有暴露 GPU 提供方选项。

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护者工作上下文 — 点击展开</summary>

`CamPlusPlusProvider` 把 `resolveModelPath` 和 `createExtractor` 作为注入的函数,而不是直接调用 model-cache 和 `sherpa-onnx-node` 模块,专门是为了让单元测试套件能用假实现去演练它的惰性加载、失败重试和阈值判断逻辑——`sherpa-onnx-node` 是通过 Node 自己的 `require`(经由 `createLazyRequire`)加载的,Vitest 的 `vi.mock` 拦截不到它,在那个边界上 mock 的话会有把假的音频字节喂给真实原生插件、导致它崩溃的风险。

</details>
