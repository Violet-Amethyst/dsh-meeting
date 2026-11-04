---
description: "Records a persistence type transition and its compatibility acknowledgement."
kind: persistence-change
---

# 2026-09-28-meeting-reasoning-effort

English | [中文](2026-09-28-meeting-reasoning-effort.zh.md)

## Summary

Records the selected reasoning effort on auxiliary meeting model requests.

## Table of Contents

- [Declaration](#declaration)
- [Compatibility](#compatibility)
- [Verification](#verification)
- [Dev Note](#dev-note)

<a id="declaration"></a>
## Declaration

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
## Compatibility

The optional reasoningEffort string is absent in older request records, which remain readable. New requests record an explicit choice when present; absence retains provider-default behavior. No Session format version change is required.

<a id="verification"></a>
## Verification

The focused assistant model, host, and view tests pass (11 tests), including live model changes, Off/Low forwarding, request logging, and speaker roles.

<a id="dev-note"></a>
## Dev Note

None.
