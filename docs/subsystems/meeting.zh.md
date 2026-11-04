# 会议

[English](meeting.md) | 中文

会议模式把一场正在进行的会议转录进 Session，并带上发言人标签。浏览器采集音频，Host 把音频流式送到云端语音识别服务，每一段最终转录文本都成为一条 Session 事件，模型则把转录内容作为运行时上下文读取。

## 包

| 包 | 角色 |
|---|---|
| [`dsh-asr`](../../packages/asr/asr/README.zh.md) | 提供方注册表 `ctx.asr`、流契约、共享 WebSocket 传输、密钥解析 |
| [`dsh-asr-assemblyai`](../../packages/asr/asr-assemblyai/README.zh.md)、[`dsh-asr-xai`](../../packages/asr/asr-xai/README.zh.md) | 注册到接缝上的云端提供方 |
| [`dsh-api-meeting-controller`](../../packages/api/meeting-controller/README.zh.md) | Session 所有的录制：音频上行、提供方流、记录的片段、投影、模型上下文、类型化 Remote |
| [`dsh-client-ui-meeting`](../../packages/client/ui-meeting/README.zh.md) | 侧栏面板、浏览器采集，以及会话中的会议视图 |

## 音频路径

浏览器把每个启用的通道——用户的麦克风，以及来自共享标签页/屏幕或某个输入设备的其他参会者——采集进一个 16 kHz 的 `AudioContext`，其 worklet 把音频切成 100 ms 的 PCM16 帧。每个通道通过一条到 `/api/meeting.audio` 的 WebSocket 发送帧，受与 `/api` 相同的信任围栏和 Cookie 认证保护。Host 只接受正在录制的会议、且该会议启用了的通道的帧；其他所有套接字都会在任何字节到达提供方之前被关闭。每个通道就是一条提供方流：麦克风不做说话人分离，标签为 `me`；其他参会者做说话人分离，按首次出现的顺序标为 `S1`、`S2`、…。

## 事件

| 事件 | 记录内容 |
|---|---|
| `meeting/start` | 一次新录制的提供方、提供方名称、语言与启用的通道 |
| `meeting/segment` | 一段最终转录文本：通道、发言人标签、文本与毫秒偏移 |
| `meeting/stop` | 录制结束的原因（`user`、`error`、`session-closed`）、片段数量，以及提供方导致结束时的失败信息 |
| `meeting/refine-start` | 已结束会议的整段录音重新转写开始，附提供方 |
| `meeting/refined` | 提供方对完整录音的转写：带 `S<n>` 发言人的片段；它在所有折叠中替换该会议的实时片段 |
| `meeting/refine-failed` | 重新转写失败；实时片段继续有效 |

`meeting` 投影把这些事件折叠成每场会议一条记录；其客户端视图携带当前会议与计数。`meeting:transcript` 运行时上下文把每一段已记录的文本渲染给模型，从头部裁剪到配置的字符预算。部分（临时）文本只到达浏览器跟随者，从不记录。[持久化变更记录](../persistence-changes/2026-09-21-meeting-events.zh.md)确认了前三种事件；整段校准事件同属 `meeting/*`，与它们一样按可忽略事件存储，其[持久化变更记录](../persistence-changes/)尚未编写。

**整段录音重新转写。** `autoRefine` 开启（默认）且会议结束时存有录音，Host 会用一次请求把混合 WAV 发给 `refineProvider`（默认：会议自己的提供方，其次是任何支持 `transcribeFile` 的已注册提供方：xAI 与 AssemblyAI），再记录 `meeting/refined`。`refineMeeting(meetingId)` 可对已结束的会议重做一次。先前的 `meeting/segment` 事件仍留在日志中。WAV 混合了麦克风与共享通道，因此校准后的发言人一律是 `S<n>`，不会还原实时的 `me` 标签。

**实时窗口。** 会议录制期间，每隔 `liveRefineIntervalMs`（默认 2 分钟；`0` 关闭），Host 会从原始分片文件中截取上一个窗口之后的音频（外加 `liveRefineOverlapMs` 的上下文），发给校准提供方，并记录带 `range` 的 `meeting/refined`。窗口在最新音频之前 `liveRefineTailMs` 处结束，避免与实时流仍在定稿的文字重叠。范围内，校准后的片段替换实时片段，发言人沿用重叠最多的实时标签，之后任何起点落在已校准范围内的实时片段都会被忽略。窗口失败会记录 `meeting/refine-failed`，下个周期再试。结束会议会取消未完成的窗口，然后进行整段录音校准。

## 浏览器界面

Session 所属的助手保留一份已提交背景 Note 和独立的私人回答。观察模式定期整理背景；即时模式暂停自动更新。两种模式均允许手动保存和重新生成；保存的 Note 保持锁定，直到显式重新生成成功。最终发言按发言人和通道组装成有界话轮；临时文本不触发回答生成。问题判断和流式回答通过独立选择的辅助模型路由分别发出可取消请求。仅活跃的辅助查看者允许自动推理；录音所有权与此独立。参见[控制器契约](../../packages/api/meeting-controller/README.zh.md#private-meeting-assistance)和[持久化记录](../persistence-changes/2026-09-23-meeting-assistant.zh.md)。

右侧栏的会议模式标签页选择音频来源、提供方和语言，通过凭据域保存提供方密钥，并开始或结束录制；会话的会议视图从日志渲染转录内容并附带实时的部分文本行。[决策记录](../../.agents/notes/implemented/architecture/2026-09-21-meeting-mode.zh.md)解释了双流的发言人归属与“仅录制时接收音频”的规则。

<!-- BEGIN GENERATED cordis-surface (gen-cordis-catalog.ts) — do not edit between markers -->

<a id="cordis-surface"></a>

## Cordis API

Generated from source by `scripts/gen-cordis-catalog.ts` (verified fresh by `pnpm run verify-cordis-catalog` in doc-sync; regenerate with `pnpm run gen-cordis-catalog`) — the language sides differ only in locale-specific paired document paths. Signature blocks use a `ts cordis-catalog` fence and keep the original source JSDoc; dispatch modes are defined in the [primer](../cordis-primer.zh.md#dispatch-modes), and the framework-inherited `ctx` API lives in [cordis-api/inherited.md](../cordis-api/inherited.md).

<a id="ctxasr--asrregistry"></a>

### `ctx.asr` — `AsrRegistry`

Provider registry: register with a disposer, look up by id, list for pickers.

```ts cordis-catalog
/**
 * Register one provider for the calling fiber's lifetime.
 * @param provider - provider whose `id` is the registry key.
 * @returns the disposer removing it; disposal also rides the calling fiber.
 * @throws when a provider with the same id is registered.
 */
register(provider: AsrProvider): () => void

/**
 * Resolve a provider or fail loud.
 * @param id - registered provider id.
 * @returns the provider.
 * @throws when no provider carries that id.
 */
get(id: AsrProviderId): AsrProvider

/**
 * Describe every registered provider in registration order.
 * @returns ids and labels for pickers.
 */
list(): AsrProviderInfo[]
```

Source: [`packages/asr/asr/src/index.ts`](../../packages/asr/asr/src/index.ts)

<a id="ctxmeetingcontroller--meetingcontroller"></a>

### `ctx.meetingController` — `MeetingController`

Typed Remote control of Session meeting recordings and their live transcript stream.

```ts cordis-catalog
/**
 * Enroll (or re-enroll) the harness user's voice for mic-channel verification, replacing any
 * previously enrolled voice.
 * @param request - the voiceprint provider id and a reference clip as base64 PCM16.
 * @throws a `meeting/voice-not-enrolled` RemoteError when the voiceprint seam is not mounted or
 * `request.providerId` is not registered on it.
 */
@Remote async enrollVoice(request: EnrollVoiceRequest): Promise<void>

/**
 * Whether a voice is currently enrolled for mic-channel verification.
 * @returns `true` once `enrollVoice` has succeeded at least once on this deployment; `false`
 * when nothing is enrolled yet, or the voiceprint seam is not mounted.
 */
@Remote async voiceEnrolled(): Promise<boolean>

/**
 * Create the working directory for a new meeting Session, so the meeting's files never land in a code workspace.
 * @returns the absolute directory, named by Host-local date and time under the meetings root.
 */
@Remote async createMeetingDirectory(): Promise<string>

/**
 * List the Session's saved recordings, oldest first.
 * @param agent - Session owner supplied by the Gateway.
 * @returns each finished WAV with its start time, duration, and size; recordings still running or never saved are absent.
 */
@Remote async recordings(agent: Agent): Promise<MeetingRecordingInfo[]>

/**
 * Describe the providers a browser can pick and the deployment defaults.
 * @returns registered providers and defaults; the default provider may be absent from the list when misconfigured.
 */
@Remote environment(): MeetingEnvironment

/**
 * Follow shared background and private answers without starting audio capture.
 * @param agent - Session owner.
 * @param active - permits automatic inference while following.
 * @param signal - viewer lifetime.
 * @returns shared Note and private answer snapshots.
 */
@Remote({ mode: 'stream' }) followAssistant(agent: Agent, active: boolean, signal: AbortSignal): AsyncIterable<AssistantSnapshot>

/**
 * Change only the meeting assistance model; null restores its configured default.
 * @param agent - owning Session.
 * @param selection - independent auxiliary model selection.
 */
@Remote async selectAssistantModel(agent: Agent, selection: AssistantModelSelection | null): Promise<void>

/**
 * Change the authoritative mode and cancel superseded requests.
 * @param agent - Session owner.
 * @param mode - freezes Note or resumes observation updates.
 */
@Remote assistantMode(agent: Agent, mode: 'observe' | 'instant'): void

/**
 * Save and pin replacement background in either mode; automatic Observe refresh cannot overwrite it.
 * @param agent - Session owner.
 * @param text - replacement background within the configured limit.
 */
@Remote saveAssistantNote(agent: Agent, text: string): void

/**
 * Regenerate background in either mode, even without new speech. Successful refresh unpins the saved background.
 * @param agent - Session owner.
 */
@Remote refreshAssistantNote(agent: Agent): void

/**
 * Start one meeting: open a provider stream per enabled source and log `meeting/start`.
 * @param agent - Session owner supplied by the Gateway.
 * @param request - provider, language, and sources.
 * @param signal - request cancellation while providers connect.
 * @returns the recording meeting.
 */
@Remote async start(agent: Agent, request: MeetingStartRequest, signal: AbortSignal): Promise<MeetingInfo>

/**
 * Stop the recording meeting: end provider streams, wait for their final segments, log `meeting/stop`.
 * @param agent - Session owner supplied by the Gateway.
 * @param meetingId - the meeting to stop; a stale id is refused.
 * @returns the stopped meeting.
 */
@Remote async stop(agent: Agent, meetingId: MeetingId): Promise<MeetingInfo>

/**
 * Follow the Session's meeting state: a snapshot, then partial text and state changes.
 * @param agent - Session owner supplied by the Gateway.
 * @param signal - physical stream cancellation.
 * @returns ordered frames for this follower.
 */
@Remote({ mode: 'stream' }) follow(agent: Agent, signal: AbortSignal): AsyncIterable<MeetingFrame>
```

Types: [Agent](core.zh.md)

Source: [`packages/api/meeting-controller/src/index.ts`](../../packages/api/meeting-controller/src/index.ts)

<a id="ctxvoiceprint--voiceprintregistry"></a>

### `ctx.voiceprint` — `VoiceprintRegistry`

Provider registry: register with a disposer, look up by id, list for pickers.

```ts cordis-catalog
/**
 * Register one provider for the calling fiber's lifetime.
 * @param provider - provider whose `id` is the registry key.
 * @returns the disposer removing it; disposal also rides the calling fiber.
 * @throws when a provider with the same id is registered.
 */
register(provider: VoiceprintProvider): () => void

/**
 * Resolve a provider or fail loud.
 * @param id - registered provider id.
 * @returns the provider.
 * @throws when no provider carries that id.
 */
get(id: VoiceprintProviderId): VoiceprintProvider

/**
 * Describe every registered provider in registration order.
 * @returns ids and labels for pickers.
 */
list(): VoiceprintProviderInfo[]
```

Source: [`packages/asr/voiceprint/src/index.ts`](../../packages/asr/voiceprint/src/index.ts)
<!-- END GENERATED cordis-surface -->
