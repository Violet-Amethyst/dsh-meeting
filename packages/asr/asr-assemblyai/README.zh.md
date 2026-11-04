---
description: "ctx.asr 的 AssemblyAI Universal-3.6 Pro Realtime 提供方：流式 v3 WebSocket、发言人标签，以及部署可以修改的查询字符串配置。"
kind: "package-reference"
---

# @deepseek-ai/dsh-asr-assemblyai

[English](README.md) | 中文

## 概述

`dsh-asr-assemblyai` 把 AssemblyAI 的流式 v3 端点注册为 `assemblyai` 提供方。适合以英语为主、需要最多十个声音实时发言人标签的会议；它通过 `language_codes` 支持中文等其他语言，并原生处理语码转换。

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

在接缝之后挂载本提供方；它注册为 `assemblyai` 并出现在会议面板的提供方选择器中。通过凭据服务以 `ASSEMBLYAI_API_KEY` 保存密钥（会议面板会写入），或在启动环境中导出它；没有可用密钥的打开会失败并指明该引用。

```yaml
- name: '@deepseek-ai/dsh-asr'
- name: '@deepseek-ai/dsh-asr-assemblyai'
```

### 配置

| 字段 | 默认值 | 含义 |
|---|---|---|
| `apiKeyEnv` | `ASSEMBLYAI_API_KEY` | API 密钥的环境变量名，每次打开时通过凭据接缝解析 |
| `endpoint` | `wss://streaming.assemblyai.com/v3/ws` | 流式 v3 WebSocket |
| `speechModel` | `universal-3-6-pro` | `speech_model` 查询值；选择器标签由它生成 |
| `mode` | `max_accuracy` | 延迟/准确度预设：`max_accuracy`、`balanced` 或 `min_latency` |
| `connectTimeoutMs` | `10000` | 从连接到厂商 `Begin` 允许的毫秒数 |
| `endTimeoutMs` | `5000` | 发送 `Terminate` 后等待厂商 `Termination` 的毫秒数 |
| `maxStreamingKeyterms` | `100` | 作为 `keyterms_prompt` 发给流式会话的词条上限；会话中用 `UpdateConfiguration` 替换 |
| `maxBatchKeyterms` | `1000` | 整段转写请求随附的 `keyterms_prompt` 词条上限 |

生成的[配置目录](../../../docs/config-catalog.zh.md#deepseek-aidsh-asr-assemblyai)是所有可接受字段及其 JSDoc 的完整来源。

### 失败

缺少密钥会以 `AsrCredentialError` 拒绝 `open`；连接被拒、就绪超时、厂商错误帧或意外关闭会以携带厂商代码与原因的 `AsrTransportError` 浮现。会议控制器把两者都报告给浏览器，并以 `error` 原因结束会议。

-----

<a id="understand-the-implementation"></a>
## 理解实现

<details>
<summary>实现内部 — 点击展开</summary>

### 协议

API 密钥放在 `Authorization` 头里；其余都是查询配置：`encoding=pcm_s16le`、`sample_rate=16000`、来自打开请求 `diarize` 的 `speaker_labels`、`session_heartbeat=true`，以及请求了语言时的 `language_codes=["<language>"]`。厂商的 `Begin` 帧标志就绪。`end_of_turn=false` 的 `Turn` 成为携带目前已定稿词语的部分片段；`end_of_turn=true` 的 `Turn` 从 `utterance`（或 `transcript`）成为一段最终片段，当一个 turn 跨多个声音时按词的发言人拆分。`Terminate` 结束流，`Termination` 完成流。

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

- **只有 `diarize` 时才有发言人标签** — 会议的麦克风通道不带标签打开，由消费者归属。
- **按 turn 定稿** — 很长且不间断的 turn 只在厂商结束它时才提交；期间由部分片段保持屏幕更新。

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护者工作上下文 — 点击展开</summary>

`tests/assemblyai.e2e.ts` 把共享的六秒素材流式发送到真实端点，并在缺少 `ASSEMBLYAI_API_KEY` 时自行跳过；任何协议变更之后都要运行它。

</details>
