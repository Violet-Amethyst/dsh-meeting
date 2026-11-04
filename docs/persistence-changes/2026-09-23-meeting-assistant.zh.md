---
description: "记录持久化类型更改及其兼容性确认。"
kind: persistence-change
---

# 2026-09-23-meeting-assistant

[English](2026-09-23-meeting-assistant.md) | 中文

## 概述

新增独立的会议助手背景、模式、已结束回答和辅助请求事件根，不改变原始会议转录事件。

## 目录

- [声明](#declaration)
- [兼容性](#compatibility)
- [验证](#verification)
- [开发备注](#dev-note)

<a id="declaration"></a>
## 声明

```yaml persistence-change
schemaVersion: 1
id: 2026-09-23-meeting-assistant
baseline: false
changes:
  - root: "event:meeting-assistant/answer"
    previous: null
    after: "2e895c39315db1193aaa5e7c14a8a99305f499dc419d26585a529e0e19b0fea5"
    decision: same-version
  - root: "event:meeting-assistant/mode"
    previous: null
    after: "2b183dc2fbe1326c66d596ab383d00b959f6ca411898545cae78ebe2bcce2c6a"
    decision: same-version
  - root: "event:meeting-assistant/note"
    previous: null
    after: "46988bacb7f81c8ed5e0ea543d23df95d1275eef492300bc67310f1a9230f458"
    decision: same-version
  - root: "event:meeting-assistant/request"
    previous: null
    after: "473a6199761c96cba34f6acbdb91b72b16131fd2cd280a83c3debb766de6c287"
    decision: same-version
```

<a id="compatibility"></a>
## 兼容性

已有日志仍然有效，并在观察模式初始化空背景。新事件根不改变现有载荷。不认识这些不可忽略事件的旧版本会拒绝新日志，需使用本版本重新打开。回答中的流式片段仅为临时状态，不作为已说出的事实重放。

<a id="verification"></a>
## 验证

辅助运行时和模型适配器测试文件的 14 项测试全部通过。会议模式浏览器快照测试通过 Note 保存、即时锁定、重新加载及原始转录事件保留检查。实际提供方延迟和桌面会议验收仍需人工检查。

<a id="dev-note"></a>
## 开发备注

无。
