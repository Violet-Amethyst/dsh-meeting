---
description: "记录持久化类型更改及其兼容性确认。"
kind: persistence-change
---

# 2026-09-21-meeting-events

[English](2026-09-21-meeting-events.md) | 中文

## 概述

新增仅记录日志的 meeting/start、meeting/segment、meeting/stop 事件，用于记录一次会议转录：录制使用的识别服务与音频通道、每一段带发言人标签的最终转录文本，以及录制结束的方式。

## 目录

- [声明](#declaration)
- [兼容性](#compatibility)
- [验证](#verification)
- [开发备注](#dev-note)

<a id="declaration"></a>
## 声明

```yaml persistence-change
schemaVersion: 1
id: 2026-09-21-meeting-events
baseline: false
changes:
  - root: "event:meeting/segment"
    previous: null
    after: "9e483937883ea66c3087c64f49d7b0a0c293be735900ac9452199907068ee724"
    decision: same-version
  - root: "event:meeting/start"
    previous: null
    after: "125adc0a26ca0a66c5364d752ec2a659fc05f5a78672a62dde04bf397bc6c58f"
    decision: same-version
  - root: "event:meeting/stop"
    previous: null
    after: "39eef4ebfd72bf3bd8e15d82f293dffffde4315354cfb1d0e209ac8ad19e0a69"
    decision: same-version
```

<a id="compatibility"></a>
## 兼容性

同一 Session 格式版本下新增三个根。现有日志不包含这些事件，因此保持有效；早于它们的读取端会拒绝携带这些事件的日志，与所有读取时必需的事件一致。这些事件仅由 Web 包的会议控制器追加。转录内容对模型可见：控制器通过 meeting 投影折叠 meeting/segment，并将其渲染为 meeting:transcript 运行时上下文，因此回放日志即可重现模型读到的内容。

<a id="verification"></a>
## 验证

pnpm exec vitest run packages/api/meeting-controller packages/client/ui-meeting：投影折叠、Loader 组合以及会议视图回放这三种事件。

<a id="dev-note"></a>
## 开发备注

无。
