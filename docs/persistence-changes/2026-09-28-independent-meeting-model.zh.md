---
description: "记录持久化类型更改及其兼容性确认。"
kind: persistence-change
---

# 2026-09-28-independent-meeting-model

[English](2026-09-28-independent-meeting-model.md) | 中文

## 概述

增加独立于普通对话的会话级辅助模型选择，并记录恢复辅助默认值的操作。

## 目录

- [声明](#declaration)
- [兼容性](#compatibility)
- [验证](#verification)
- [开发备注](#dev-note)

<a id="declaration"></a>
## 声明

```yaml persistence-change
schemaVersion: 1
id: 2026-09-28-independent-meeting-model
baseline: false
changes:
  - root: "event:meeting-assistant/model"
    previous: null
    after: "6120b90951c496c89accd30e52fab91a55668eb5e308c30c345fb02636877bd0"
    decision: same-version
```

<a id="compatibility"></a>
## 兼容性

新增 meeting-assistant/model 事件保存选择或 null。旧会议没有覆盖项，使用辅助默认值；未配置默认值时跟随对话模型。新增快照字段均可选。meetingAssistant 投影版本增加，用日志重建缓存；不重写日志，也不增加 Session 格式版本。

<a id="verification"></a>
## 验证

模型、Host、辅助界面和模型菜单定向测试通过（32 个），覆盖默认／覆盖／重置优先级、辅助选择持久化及 WebKit 鼠标焦点顺序。

<a id="dev-note"></a>
## 开发备注

无。
