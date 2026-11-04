---
description: "Records a persistence type transition and its compatibility acknowledgement."
kind: persistence-change
---

# 2026-09-21-meeting-events

English | [中文](2026-09-21-meeting-events.zh.md)

## Summary

Adds the log-only meeting/start, meeting/segment, and meeting/stop events that record a meeting transcription: which provider and audio channels a recording used, every finalized transcript segment with its speaker label, and how the recording ended.

## Table of Contents

- [Declaration](#declaration)
- [Compatibility](#compatibility)
- [Verification](#verification)
- [Dev Note](#dev-note)

<a id="declaration"></a>
## Declaration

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
## Compatibility

Three new roots in the same Session format version. Existing logs contain no such events and stay valid; readers that predate them refuse a log carrying them, as every required-on-read event does. The events are appended only by the meeting controller of the Web bundle. The transcript is model-visible: the controller folds meeting/segment through the meeting projection and renders it as the meeting:transcript runtime context, so replaying the log reproduces what the model read.

<a id="verification"></a>
## Verification

pnpm exec vitest run packages/api/meeting-controller packages/client/ui-meeting: the projection fold, the Loader composition, and the meeting view replay the three events.

<a id="dev-note"></a>
## Dev Note

None.
