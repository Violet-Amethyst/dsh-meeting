# Agent Note：会议模式

Status: implemented

[English](2026-09-21-meeting-mode.md) | 中文

## 问题

用户希望在 Session 内带发言人标签地转录一场正在进行的会议，保留转录内容以便模型稍后总结，并能在多家云端语音识别厂商之间选择。现有的语音输入（一个外部插件）只把麦克风片段转写进输入框；它没有流式识别、没有说话人分离，也没有持久记录。

## 决策

流式语音识别是一个能力接缝。[`dsh-asr`](../../../../packages/asr/asr/README.zh.md) 拥有 `ctx.asr`、流契约（输入 16 kHz PCM16，输出带厂商发言人标签的部分与最终片段）、共享的 WebSocket 传输，以及每次打开时的密钥解析。每家厂商是一个注册 `AsrProvider` 的包；本次交付四家：AssemblyAI、xAI、Speechmatics 和 Soniox。

[`dsh-api-meeting-controller`](../../../../packages/api/meeting-controller/README.zh.md) 是消费者。一场会议为每个启用的音频通道开一条独立的提供方流：麦克风不做说话人分离，始终标为 `me`；其他参会者使用厂商的说话人分离，按首次出现顺序重标为 `S1`、`S2`、…。每一段最终文本都作为 `meeting/segment` 追加，由 `meeting` 投影折叠，并渲染进 `meeting:transcript` 运行时上下文，因此模型读到的正是日志中的内容。

音频通过 `/api/meeting.audio` 上的专用 WebSocket 到达 Host，受与 `/api` 相同的信任围栏和 Cookie 认证保护。Host 只接受正在录制的会议、且该会议启用了的通道的二进制帧；其他所有套接字都会在任何字节到达提供方之前以 1008 关闭。这是安全不变量，不是配置字段。

[`dsh-client-ui-meeting`](../../../../packages/client/ui-meeting/README.zh.md) 在浏览器中采集音频（麦克风和输入设备用 `getUserMedia`，共享标签页或屏幕用 `getDisplayMedia`），在 AudioWorklet 中切出 100 ms 的帧，并把日志中的转录内容渲染为一个会话视图。

## 考虑过的替代方案

**单条混合流加能量归属。** 更便宜（只有一条流），但“me”标签将依赖比较麦克风能量与混音的启发式；双流让归属是确定的。混合模式仍可作为后续配置。

**通过 Remote 流复用通道传音频。** 复用通道拒绝二进制帧且只承载 Host 到客户端的流，音频将不得不按帧用 base64 的一元调用发送。专用升级路由让帧保持二进制，并让 Host 在任何解码之前拒绝它们。

**把提供方密钥放进配置。** 密钥属于凭据域；提供方只声明一个环境变量引用并在每次打开时解析，会议面板通过现有的凭据 Remote 写入密钥。

**转录只作为客户端投影。** 模型必须能读到转录内容，因此片段是 Session 事件；浏览器视图折叠同样的事件，而不是另设存储。

## 影响

厂商包只包含其协议：URL 或配置帧、帧解码与片段映射。新增本地子进程提供方意味着不借助 WebSocket 助手自行实现 `AsrStream`。

两个通道都启用时，一场会议消耗两份提供方流时长。Host 重启会在没有 `meeting/stop` 的情况下结束正在进行的会议；下一次开始时会以 `session-closed` 关闭它。

录音、笔记、专用会议工作区、自动纪要以及 Electron 采集处理器均推迟；Chrome 系浏览器中的 Web 客户端是当前支持的运行环境。

模型可见的转录只携带会议序号与通道偏移，不含会议 id 或墙上时钟时间，因此 `meeting-transcript` 无头快照可以逐字节回放；SDK 配置不组合会议插件，其投影保持不变。
