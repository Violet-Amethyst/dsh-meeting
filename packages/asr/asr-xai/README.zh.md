---
description: "ctx.asr 的 xAI Grok Voice Transcribe 提供方：/v1/stt WebSocket、带发言人 id 的整句最终片段，以及部署可以修改的查询字符串配置。"
kind: "package-reference"
---

# @deepseek-ai/dsh-asr-xai

[English](README.md) | 中文

## 概述

`dsh-asr-xai` 把 xAI 的语音识别 WebSocket 注册为 `xai` 提供方。适合最看重准确度的英语会议；说话人分离不另收费。中文不在 xAI 文档列出的语言之中，因此以中文为主的会议应选择其他提供方。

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

在接缝之后挂载本提供方；它注册为 `xai` 并出现在会议面板的提供方选择器中。通过凭据服务以 `XAI_API_KEY` 保存密钥（会议面板会写入），或在启动环境中导出它；没有可用密钥的打开会失败并指明该引用。

```yaml
- name: '@deepseek-ai/dsh-asr'
- name: '@deepseek-ai/dsh-asr-xai'
```

### 配置

| 字段 | 默认值 | 含义 |
|---|---|---|
| `apiKeyEnv` | `XAI_API_KEY` | API 密钥的环境变量名，每次打开时通过凭据接缝解析 |
| `endpoint` | `wss://api.x.ai/v1/stt` | 语音识别 WebSocket |
| `model` | `grok-voice-transcribe-2.0` | `model` 查询值 |
| `endpointingMs` | `400` | 一句话定稿前的静音毫秒数 |
| `connectTimeoutMs` | `10000` | 从连接到 `transcript.created` 允许的毫秒数 |
| `endTimeoutMs` | `5000` | 发送 `audio.done` 后等待 `transcript.done` 的毫秒数 |
| `managementKeyEnv` | *（未设置）* | xAI 独立 Management API 密钥的环境变量名；未设置则禁用余额能力 |
| `teamId` | *（未设置）* | Management API 余额接口所限定的 xAI 团队 id；须与 `managementKeyEnv` 同时设置 |

生成的[配置目录](../../../docs/config-catalog.zh.md#deepseek-aidsh-asr-xai)是所有可接受字段及其 JSDoc 的完整来源。

会议词典以重复的 `keyterm` 参数发送给 xAI，用于流地址和文件表单，上限为厂商规定的 100 个词。xAI 没有提供会中修改的方式，会议期间学到的词从下一条流开始生效。

### 账户余额

同时设置 `managementKeyEnv` 与 `teamId` 后，提供方会获得一个可选的 `getBalance()` 方法（[dsh-asr](../asr/README.zh.md) 中 `AsrProvider` 的一部分），通过 Management API 的 `GET /v1/billing/teams/{team_id}/prepaid/balance` 获取 xAI 的预付余额——这是与流式识别 `apiKeyEnv` 不同的独立凭据。任一字段缺失时 `getBalance()` 会解析为 `null` 而不是拒绝，因此消费方可以无条件调用它来判断该能力是否已配置。只设置其中一个字段会在插件加载时直接报错失败。

厂商这个接口本质是一份购买/消费流水，不是直接的余额字段：它返回 `total.val`（字符串形式的美分），只要还有未花完的预付余额就是负数（`PURCHASE`/`AUTO_PURCHASE` 充值记为负数，`SPEND` 消费记为正数）。`getBalance()` 会把它取反（`amount = -total.val / 100`），所以正数代表剩余余额、负数代表消费已超过购买——已对照真实账户验证过。

### 失败

缺少密钥会以 `AsrCredentialError` 拒绝 `open`；连接被拒、就绪超时、厂商错误帧或意外关闭会以携带厂商代码与原因的 `AsrTransportError` 浮现。会议控制器把两者都报告给浏览器，并以 `error` 原因结束会议。

-----

<a id="understand-the-implementation"></a>
## 理解实现

<details>
<summary>实现内部 — 点击展开</summary>

### 协议

API 密钥作为 bearer 令牌传输；查询携带 `encoding=pcm`、`sample_rate=16000`、`interim_results=true`、`endpointing`、来自打开请求的 `diarize`，以及请求了语言时的 `language`。`transcript.created` 标志就绪。`transcript.partial` 事件在 `speech_final` 为 true 之前都是部分片段，为 true 时携带完整拼接的整句并成为最终片段，多个声音共享时按词的发言人拆分；块级定稿事件（有 `is_final` 而无 `speech_final`）仍作为部分片段，因此没有文本被记录两次。`audio.done` 结束流，`transcript.done` 完成流；时间以秒到达并被转换为毫秒。

### 源码地图

| 文件 | 角色 |
|---|---|
| [`src/index.ts`](src/index.ts) | 插件入口：`Config`、密钥解析、提供方注册 |
| [`src/provider.ts`](src/provider.ts) | 提供方：请求 URL 或配置帧、帧解码、片段映射 |
| — | 不发布运行时不变量伴侣；提供方除一条打开的流外不持有状态，并通过接缝报告所有失败。 |

</details>

-----

<a id="further-exploration"></a>
## 延伸阅读

- [dsh-asr](../asr/README.zh.md) — 本提供方注册到的接缝及其使用的传输。
- [会议子系统](../../../docs/subsystems/meeting.zh.md) — 一场会议如何为每个音频通道打开一条流。
- [asr 包地图](../README.zh.md) — 其他提供方。

-----

<a id="model-experience"></a>
## 模型体验

间接地，通过 `dsh-api-meeting-controller`，它把本提供方的最终片段记录为 `meeting/segment` 事件并渲染进会议转录上下文。

#### KV Cache 影响

没有直接失效；上述消费者拥有转录上下文及其增长。

## 已知限制与待办

<a id="known-limitations-and-deferred-work"></a>

- **没有文档化的中文支持** — 厂商列出 25 种语言且不含中文；提供方会原样传递请求的语言，结果由厂商决定。
- **按整句定稿** — 只有在厂商结束一句话时才记录文本，因此 `endpointingMs` 在延迟与碎片化之间取舍。

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护者工作上下文 — 点击展开</summary>

`tests/xai.e2e.ts` 把共享的六秒素材流式发送到真实端点，并在缺少 `XAI_API_KEY` 时自行跳过；任何协议变更之后都要运行它。

</details>
