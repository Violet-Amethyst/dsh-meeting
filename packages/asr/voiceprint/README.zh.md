---
description: "本地声纹识别接缝：提供方注册表 ctx.voiceprint、每个提供方都要提供的注册/匹配契约，以及存放已注册声纹的持久化域。"
kind: "package-reference"
---

# @deepseek-ai/dsh-voiceprint

[English](README.md) | 中文

## 概述

`dsh-voiceprint` 是本地声纹识别的 Service Definition：在一条混合了多人声音的音频通道里，把已注册的那一个人和其他所有人区分开。提供方包在 `ctx.voiceprint` 上注册 `VoiceprintProvider`；消费者先为本地驾驶座用户注册一段参考音频，之后把后续音频跟存下来的声纹做比对。本包还声明了已注册声纹所在的持久化域,消费者不用自己发明一套存储格式。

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

在任何提供方与消费者之前挂载接缝：

```yaml
- name: '@deepseek-ai/dsh-voiceprint'
- name: '@deepseek-ai/dsh-voiceprint-camplusplus'
```

### 注册表

`ctx.voiceprint.register(provider)` 返回一个销毁器并随注册它的 fiber 一起消亡；重复的 id 会抛错。`ctx.voiceprint.get(id)` 在没有任何提供方携带该 id 时抛错并列出可用的 id。`ctx.voiceprint.list()` 为选择器描述提供方：`id` 与 `label`。

### 注册/匹配契约

`provider.enroll(clip)` 从一段干净的单人参考音频中提取一个可复用的声纹向量；`provider.match(profile, clip)` 把一段候选音频跟之前注册的声纹向量比对，返回 `{ isMatch, score }`。两者都是一次处理一段有边界的短音频——这个接缝本身没有流式契约；消费者如果要对一条实时流做验证，自己负责切出有边界的音频窗口，逐段调用 `match`。一段音频是单声道 16 kHz 有符号 16 位小端 PCM，跟 `dsh-asr` 接缝用的 `AsrAudioFormat` 一致,所以已经在为转写而采集音频的消费者可以直接复用同一份缓冲区。

### 持久化声纹

`voiceprintDomainSpec`(通过 `ctx.storageDomain.open` 打开)声明了一张 `profile` 表,只在 `VOICEPRINT_SELF_KEY`('self')这一个槽位存一条记录——这个接缝只注册一个人的声音,也就是本地驾驶座用户,不是一组已识别身份的人。存下的记录是 `{ providerId, embedding, enrolledAt }`;`embedding` 是提供方自己给出的、对 JSON 友好的不透明向量。

-----

<a id="understand-the-implementation"></a>
## 理解实现

<details>
<summary>实现内部 — 点击展开</summary>

### 源码地图

| 文件 | 角色 |
|---|---|
| [`src/index.ts`](src/index.ts) | `VoiceprintRegistry`(`ctx.voiceprint`)、`voiceprintProviderId` 与再导出 |
| [`src/types.ts`](src/types.ts) | 提供方、音频片段、声纹向量与匹配结果类型(客户端安全) |
| [`src/spec.ts`](src/spec.ts) | `voiceprintDomainSpec`、持久化声纹记录的 schema、`VOICEPRINT_SELF_KEY` |
| — | 不发布运行时不变量伴侣;注册表只拥有一个 map,其唯一关系是 id 唯一性,在注册时强制。 |

</details>

-----

<a id="further-exploration"></a>
## 延伸阅读

- [asr 包地图](../README.zh.md) — 这个包设计上要配合的姊妹语音识别接缝。
- [能力接缝](../../../docs/capability-seams.zh.md) — Service Definition / Provider / Consumer 三种角色。

-----

<a id="model-experience"></a>
## 模型体验

无,因为接缝只比对音频声纹,从不接触模型请求;消费者拥有匹配结果的所有面向模型的渲染(例如 `meeting/segment` 的发言人标签)。

#### KV Cache 影响

这里没有任何内容进入模型请求,因此提供方缓存复用不受影响。

## 已知限制与待办

<a id="known-limitations-and-deferred-work"></a>

- **本包不随附提供方** — `dsh-voiceprint` 只是 Service Definition;提供方包(例如一个跑在 ONNX 上的 CAM++ 实现)单独在这个接缝上注册。
- **每个域只注册一个人的声音** — profile 表只有一个 `self` 槽位;如果消费者需要区分好几个已注册的人,而不只是"我 vs. 其他所有人",需要另一套域结构。
- **没有流式契约** — `match` 一次接收一段有边界的音频;消费者如果要验证一条实时流,自己负责切窗口和缓冲。

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护者工作上下文 — 点击展开</summary>

声纹持久化域放在本包而不是消费者(`meeting-controller`)里,是因为这是接缝自己的持久化状态——任何消费者,不只是会议模式,注册或读取同一个"self"声纹时,都应该读到同一条记录。

</details>
