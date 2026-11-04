---
description: "流式语音识别接缝：提供方注册表 ctx.asr、每个提供方都要提供的片段流、共享的 WebSocket 传输，以及每次打开时的 API 密钥解析。"
kind: "package-reference"
---

# @deepseek-ai/dsh-asr

[English](README.md) | 中文

## 概述

`dsh-asr` 是流式语音识别的 Service Definition。厂商包在 `ctx.asr` 上注册 `AsrProvider`；消费者按 id 选择提供方、打开一条流、写入 16 kHz PCM16 帧，并读取带发言人标签的部分与最终片段。本包还随附云端提供方共用的 WebSocket 传输与凭据解析，因此厂商包只剩下它的协议。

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
- name: '@deepseek-ai/dsh-asr'
- name: '@deepseek-ai/dsh-asr-xai'
```

### 注册表

`ctx.asr.register(provider)` 返回一个销毁器并随注册它的 fiber 一起消亡；重复的 id 会抛错。`ctx.asr.get(id)` 在没有任何提供方携带该 id 时抛错并列出可用的 id。`ctx.asr.list()` 为选择器描述提供方：`id`、`label`、能重新转写整段录音的提供方的 `fileLabel`，以及每个提供方解析的 `credentialRef` 环境变量名。打开流或整段转写的请求可以带 `vocabulary`，即需要优先识别的词和短语；厂商支持会话中修改时，流会提供 `updateVocabulary`，不支持词表的提供方会忽略它。

### 流契约

`provider.open({ language?, diarize, signal })` 在厂商开始接受音频时兑现；密钥缺失、连接被拒或就绪超时都会拒绝。流的 `write(pcm16)` 发送一帧单声道 16 kHz 有符号 16 位小端音频；`end()` 告知厂商不再有音频并等待其最终结果；`segments` 按厂商顺序产出 `{ text, speaker?, startMs, endMs, final }`，在 `end()` 之后、中止时或随厂商失败而结束。部分片段会被同一通道的下一个部分或最终片段取代；发言人标签是厂商自己的，由消费者归一化。

### 提供方支持

`openAsrWebSocket(options)` 连接 Node 的全局 `WebSocket`（undici，因此进程代理策略生效），发送可选的问候帧，转发二进制帧，通过厂商的 `AsrWireProtocol` 解码 JSON 文本帧，并把 `ready`、`segment`、`finished`、`error` 事实转成流。`segmentsBySpeaker(words, final, joiner)` 在发言人边界处把词级结果折叠成片段。`resolveAsrApiKey(ctx, label, ref)` 在凭据接缝已挂载时从它读取，否则从启动环境读取，且每次打开都读。

-----

<a id="understand-the-implementation"></a>
## 理解实现

<details>
<summary>实现内部 — 点击展开</summary>

### 源码地图

| 文件 | 角色 |
|---|---|
| [`src/index.ts`](src/index.ts) | `AsrRegistry`（`ctx.asr`）、`asrProviderId` 与再导出 |
| [`src/types.ts`](src/types.ts) | 提供方、请求、流与片段类型（客户端安全） |
| [`src/ws-stream.ts`](src/ws-stream.ts) | WebSocket 传输、`AsrSegmentQueue`、`AsrTransportError`、`segmentsBySpeaker` |
| [`src/credential.ts`](src/credential.ts) | 每次打开时的 API 密钥解析与 `AsrCredentialError` |
| [`src/config.ts`](src/config.ts) | `asrTimeoutFields`：每个提供方 `Config` 展开的超时字段 |
| — | 不发布运行时不变量伴侣；注册表只拥有一个 map，其唯一关系是 id 唯一性，在注册时强制。 |

### 传输生命周期

套接字打开后发送问候帧，就绪要么立即（`readyOnOpen`）要么等第一个解码出的 `ready` 事实；`connectTimeoutMs` 限制这段等待。并发的 `end()` 调用共用一次告别帧发送和完成结果；告别帧之后的写入被忽略，中止会结束待完成的关闭操作。收尾超时或解码异常会关闭套接字，并让片段可迭代对象报错，而不是报告转写完整。失败以代码 1000 关闭套接字——客户端除 3000–4999 外唯一可发送的代码。

</details>

-----

<a id="further-exploration"></a>
## 延伸阅读

- [会议子系统](../../../docs/subsystems/meeting.zh.md) — 控制器如何消费这个接缝。
- [asr 包地图](../README.zh.md) — 各提供方包。
- [能力接缝](../../../docs/capability-seams.zh.md) — Service Definition / Provider / Consumer 三种角色。

-----

<a id="model-experience"></a>
## 模型体验

无，因为接缝只在提供方与消费者之间传输音频和片段；会议控制器拥有所有面向模型的渲染。

#### KV Cache 影响

这里没有任何内容进入模型请求，因此提供方缓存复用不受影响。

## 已知限制与待办

<a id="known-limitations-and-deferred-work"></a>

- **只有一种音频格式** — 每个提供方都接收单声道 16 kHz PCM16；使用其他格式的消费者要在写入前重采样。
- **仅限 WebSocket** — 共享传输覆盖 JSON-over-WebSocket 的厂商；本地子进程提供方需自行实现 `AsrStream`。
- **`ws` 客户端不走代理** — 传输依赖 undici 的全局分发器；自己打开套接字的厂商 SDK 必须自行通过 `proxyRouteFor` 路由。

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护者工作上下文 — 点击展开</summary>

`AsrSegmentQueue` 被导出，以便提供方测试和会议控制器的测试可以手动驱动一条流。

</details>
