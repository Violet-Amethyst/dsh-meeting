---
description: "记录持久化类型更改及其兼容性确认。"
kind: persistence-change
---

# 2026-09-28-meeting-reasoning-effort

[English](2026-09-28-meeting-reasoning-effort.md) | 中文

## 概述

在会议辅助模型请求中记录所选推理等级。

## 目录

- [声明](#declaration)
- [兼容性](#compatibility)
- [验证](#verification)
- [开发备注](#dev-note)

<a id="declaration"></a>
## 声明

```yaml persistence-change
schemaVersion: 1
id: 2026-09-28-meeting-reasoning-effort
baseline: false
changes:
  - root: "event:meeting-assistant/request"
    previous: "2026-09-23-meeting-assistant"
    after: "5be2e2cf5c02a4ba974b527abb85b07d162fb9504f8a69a1f1dc853531652ec6"
    decision: same-version
```

<a id="compatibility"></a>
## 兼容性

旧请求记录没有可选 reasoningEffort 字符串，仍可读取。新请求在存在明确选择时记录该字段；缺失保持提供方默认行为。不需要改变 Session 格式版本。

<a id="verification"></a>
## 验证

辅助模型、Host 和界面的定向测试全部通过（11 个），覆盖实时模型切换、Off/Low 传递、请求记录和发言角色。

<a id="dev-note"></a>
## 开发备注

无。
