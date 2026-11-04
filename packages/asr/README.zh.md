---
description: "流式语音识别包族的包地图：提供方接缝，以及把会议音频转录为带发言人标签文本的云端提供方。"
kind: "package-group"
---

# asr/ — 流式语音识别包族

[English](README.md) | 中文

## 概述

`asr/` 下的包通过可互换的云端提供方，把实时的 16 kHz PCM 音频转成带发言人标签的转录片段。部署挂载接缝以及任意一组提供方；会议控制器为每个音频通道打开一条流，并把每一段最终文本记录进 Session 日志。这个包族用于带说话人分离的实时转录，不用于文件转写或语音合成。

## 目录

- [包](#packages)
- [相关文档](#related-documentation)
- [开发备注](#dev-note)

-----

<a id="packages"></a>
## 包

七个包扮演语音识别与本地声纹识别的各个角色；子系统页面拥有完整的词汇与契约。

| 包 | 角色 | ctx 键 |
|---|---|---|
| [`asr/`](asr/README.zh.md) | 提供方注册表、流契约、共享 WebSocket 传输，以及每次打开时的密钥解析 | `ctx.asr` |
| [`asr-assemblyai/`](asr-assemblyai/README.zh.md) | AssemblyAI Universal-3.6 Pro Realtime | 注册到 `ctx.asr` |
| [`asr-xai/`](asr-xai/README.zh.md) | xAI Grok Voice Transcribe | 注册到 `ctx.asr` |
| [`voiceprint/`](voiceprint/README.zh.md) | 本地声纹识别提供方注册表与注册/匹配契约 | `ctx.voiceprint` |
| [`voiceprint-camplusplus/`](voiceprint-camplusplus/README.zh.md) | CAM++(3D-Speaker)声纹嵌入模型，通过 `sherpa-onnx-node` 本地运行 | 注册到 `ctx.voiceprint` |

-----

<a id="related-documentation"></a>
## 相关文档

- [会议子系统](../../docs/subsystems/meeting.zh.md) — 接缝契约、会议控制器、浏览器界面与记录的事件。
- [dsh-api-meeting-controller](../api/meeting-controller/README.zh.md) — 为 Session 打开提供方流的消费者。

<a id="dev-note"></a>
## 开发备注

<details>
<summary>维护者工作上下文 — 点击展开</summary>

本地提供方（通过子进程运行的 FunASR 或 SenseVoice）会注册到同一个接缝上；`asr/` 中的传输助手是 WebSocket 专用的，所以本地提供方需要自带流实现。

</details>
