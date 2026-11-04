---
description: "Records a persistence type transition and its compatibility acknowledgement."
kind: persistence-change
---

# 2026-09-23-meeting-assistant

English | [中文](2026-09-23-meeting-assistant.zh.md)

## Summary

Adds separate meeting assistant background, mode, settled-answer and auxiliary-request event roots without changing original meeting transcript events.

## Table of Contents

- [Declaration](#declaration)
- [Compatibility](#compatibility)
- [Verification](#verification)
- [Dev Note](#dev-note)

<a id="declaration"></a>
## Declaration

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
## Compatibility

Existing journals remain valid and initialize an empty background in Observe mode. The new event roots do not alter existing payloads. Older builds that do not recognize these non-ignorable events refuse new journals; use this build to reopen them. Pending answer chunks remain transient and are not replayed as spoken facts.

<a id="verification"></a>
## Verification

The assistant runtime and model-adapter test files passed all 14 tests. The meeting-mode browser snapshot test passed Note saving, Instant locking, reload, and preservation of original transcript events. Real provider latency and desktop meeting acceptance are still manual checks.

<a id="dev-note"></a>
## Dev Note

None.
