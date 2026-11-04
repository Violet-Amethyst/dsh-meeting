---
description: "Records a persistence type transition and its compatibility acknowledgement."
kind: persistence-change
---

# 2026-09-28-independent-meeting-model

English | [中文](2026-09-28-independent-meeting-model.zh.md)

## Summary

Adds a Session-specific auxiliary model selection independently of Chat and records explicit reset to the configured assistance default.

## Table of Contents

- [Declaration](#declaration)
- [Compatibility](#compatibility)
- [Verification](#verification)
- [Dev Note](#dev-note)

<a id="declaration"></a>
## Declaration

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
## Compatibility

The new meeting-assistant/model event stores a selection or null. Older meetings have no override and use the assistance default, or Chat when no default is configured. New snapshot fields are optional. The meetingAssistant projection version increases to rebuild caches from the journal; no journal rewrite or Session version bump is needed.

<a id="verification"></a>
## Verification

Focused model, host, Assist view, and model-menu tests pass (32 tests), covering default/override/reset precedence, persisted auxiliary selection, and WebKit mouse focus ordering.

<a id="dev-note"></a>
## Dev Note

None.
