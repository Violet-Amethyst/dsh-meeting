---
description: "Session 所有的会议录制：浏览器音频上行、每个通道一条提供方流、记录的转录片段、会议投影、模型读取的转录上下文，以及浏览器驱动的类型化 Remote。"
kind: "package-reference"
---

# @deepseek-ai/dsh-api-meeting-controller

[English](README.md) | 中文

## 概述

`dsh-api-meeting-controller` 为 Session 录制会议。浏览器开始一场会议，通过专用 WebSocket 流式发送麦克风与其他参会者的音频，并跟随实时状态；Host 为每个通道打开一条 `ctx.asr` 流，标记发言人，把每一段最终文本追加到 Session 日志，把日志折叠进 `meeting` 投影，并把转录内容渲染进每一次模型请求。只有在该会议正在录制时才接受音频。

## 目录

- [使用本包](#use-this-package)
- [理解实现](#understand-the-implementation)
- [延伸阅读](#further-exploration)
- [模型体验](#model-experience)
- [已知限制与待办](#known-limitations-and-deferred-work)
- [开发备注](#dev-note)

-----

<a id="use-this-package"></a>
## 使用本包

在接缝和至少一个提供方之后挂载控制器，并指定浏览器预选的提供方：

```yaml
- name: '@deepseek-ai/dsh-api-meeting-controller'
  config:
    defaultProvider: assemblyai
    defaultLanguage: en
```

| 字段 | 默认值 | 含义 |
|---|---|---|
| `defaultProvider` | （必填） | 浏览器预选的提供方 id；请求的 id 未注册时会议拒绝开始 |
| `defaultLanguage` | （未设置） | 浏览器预选的 BCP-47 语言提示；未设置时由提供方检测语言 |
| `maxFrameBytes` | `65536` | 上行接受的最大二进制音频帧 |
| `maxBufferedBytes` | `1048576` | 每个跟随者被断开前可排队的帧字节数 |
| `contextMaxChars` | `20000` | 渲染进每次模型请求的转录内容的字符预算 |
| `meetingsRoot` | `<harness home>/meetings` | 存放所有会议目录与已保存录音的目录 |
| `sessionsRoot` | `<harness home>/sessions` | JSONL Session 存储根目录，被删除会议的日志从这里移出 |
| `trashRetentionDays` | `30` | 被删除的会议在 `<meetingsRoot>/.trash` 中保留的天数，到期后由下一次 Host 启动清除 |
| `recordAudio` | `true` | 是否把录音保存为 WAV 文件；不影响转录 |
| `correction.enabled` | `true` | 是否由模型校正转录；开启时，停止会议只校正剩余部分，不再重新转写整段录音 |
| `correction.intervalMs` | `600000` | 会议进行中两次校正之间的毫秒数 |
| `correction.provider` / `correction.model` | `deepseek-official` / `deepseek-flash` | 负责校正的模型；应选快速、便宜的模型 |
| `correction.reasoningEffort` | `low` | 每次请求的推理强度；`off` 修不对专有名词，还会学到错误拼写 |
| `correction.maxOutputTokens` | `32000` | 每次请求的输出上限，含推理 |
| `correction.confirmAfterMeetings` | `2` | 自动学到的词在多少场会议出现后确认 |
| `correction.confirmHighCertainty` | `true` | 模型高度确定的词是否立即确认 |
| `correction.maxFavouredTerms` | `100` | 发给识别服务的已确认词上限 |

生成的[配置目录](../../../docs/config-catalog.zh.md#deepseek-aidsh-api-meeting-controller)是所有可接受字段的完整来源。

### Remote 命名空间 `meeting`

| 方法 | 效果 |
|---|---|
| `environment()` | 已注册的提供方及其凭据引用、默认提供方、默认语言，以及已注册的声纹提供方 id（未挂载时缺席） |
| `start(agentId, request)` | 为每个启用的来源打开一条提供方流，追加 `meeting/start`，返回正在录制的会议；已有录制时以 `meeting/active` 拒绝，提供方无法打开时以 `meeting/provider-failed` 拒绝 |
| `stop(agentId, meetingId)` | 结束提供方流，等待其最终片段，追加 `meeting/stop`；过期的 id 以 `meeting/unavailable` 拒绝 |
| `follow(agentId)` | 先一个快照帧，然后是 `partial` 与 `state` 帧；每一帧携带单调递增的 `sequence` |
| `enrollVoice(request)` | 用已注册的声纹提供方注册（或替换）harness 用户的参考声音；没有挂载声纹提供方或请求的 id 未注册时以 `meeting/voice-not-enrolled` 拒绝 |
| `voiceprintStatus()` | 返回中文、英语和旧版通用样本的保存状态，声纹向量留在 Host |
| `voiceEnrolled()` | 本部署是否已至少成功执行过一次 `enrollVoice` |
| `createMeetingDirectory()` | 在 `meetingsRoot` 下新建一个以 Host 本地日期时间命名的会议目录（`2026-09-28-1405`，重名时依次加 `-2`、`-3`、…），返回其绝对路径 |
| `deleteMeeting(sessionId)` | 把已结束会议的目录和录音移到 `<meetingsRoot>/.trash/<sessionId>`。正在录音、重转或运行的 Session，与其他 Session 共用目录的 Session，以及目录不直接位于 `meetingsRoot` 下的 Session 都会被拒绝。没有 Agent 持有 Session 日志时立即移动，否则在下一次 Host 启动时移动 |
| `deletedMeetings()` | 返回回收目录中的 Session id，会议列表据此隐藏它们 |
| `recordings(agentId)` | 该 Session 已保存的录音，按时间先后排列，各带开始时间、时长和大小 |
| `listVocabulary()` / `saveVocabularyTerm(request)` / `deleteVocabularyTerm(term)` | 读取和编辑会议词典；保存的词保留给定的写法和状态 |

### 音频上行

每个 Session 同时只允许一个启动操作连接提供方。通道失败会中止正在连接的其他通道；Session 释放会等待启动清理完成。并发停止操作共用一次完成结果，收尾时的提供方失败会记录错误停止，而不会让会议一直处于停止中。

浏览器在通过保护 `/api` 的信任围栏和 Cookie 认证之后打开 `wss://<origin>/api/meeting.audio?sessionId=&meetingId=&source=mic|others`，然后发送二进制 PCM16 帧。会议未在录制、会议未启用该通道或地址格式错误的套接字会在任何字节到达提供方之前以 1008 关闭；文本帧以 1003 关闭；超过 `maxFrameBytes` 的帧以 1009 关闭；结束会议会以 1000 关闭所有套接字。

### 会议目录与录音

新建的会议 Session 在 `createMeetingDirectory()` 创建的专属目录中运行，因此会议期间模型写入的文件不会进入代码工作区。开启 `recordAudio` 时，会议录制期间每个通道把原始 PCM16 追加到一个隐藏的分段文件，并按其第一帧到达的时间定位。结束时，两个通道在记录 `meeting/stop` 之前混合成一个单声道 16 kHz 16 位 WAV，文件名为 `<YYYY-MM-DD-HHmmss>-<meetingId>.wav`；保存失败会作为这次停止的 `error` 记录，但不会阻止停止。工作目录是会议目录的 Session 把录音放在该目录的 `recordings/` 中；其他 Session 放在 `<meetingsRoot>/other/<sessionId>/recordings/`。`<meetingsRoot>/.sessions/<sessionId>.path` 记录每个 Session 的录音位置。

录音下载路由支持单个字节范围，媒体元素可以据此跳转；`disposition=inline` 去掉附件响应头，用于页内播放。

`GET` 或 `HEAD` `/api/meeting.recording?sessionId=&meetingId=` 在与 `/api` 相同的信任围栏和 Cookie 之后，以 `audio/wav` 附件形式提供一条录音。id 格式错误时返回 400，没有已完成的录音时返回 404，且不回显 Host 路径。

### 发言人与事件

麦克风通道是 `me`；若会议以 `headphonesDetected: false` 开始，则每一段最终麦克风片段都会与已注册的声音比对，标为 `me` 或 `other`。其他参会者通道带说话人分离打开，并按首次出现的顺序把每个厂商标签映射为 `S1`、`S2`、…；没有返回标签的厂商得到 `S1`。每一段最终文本作为 `meeting/segment` 追加；部分片段只到达跟随者。会议进行中被销毁的 Session 会记录原因为 `session-closed` 的 `meeting/stop`；提供方失败记录原因 `error` 并附消息。Host 崩溃遗留的、没有 stop 的 `meeting/start` 会在下一次开始会议时被关闭，关闭前先混合该录音留在磁盘上的音频。

<a id="correction-and-vocabulary"></a>
### 校正与词典

会议录制期间，每隔 `correction.intervalMs`，把窗口重转已经覆盖的那一段，连同实时流对同一段的版本、上一轮留下的不超过 80 词的摘要、最近四行已校正文字和词典，一起发给校正模型。回答保留每一行的时间和发言人，记录为 `meeting/corrected`；请求先记录为 `meeting/correct-request`，失败记录为 `meeting/correct-failed`，这一段留给下一轮。停止时只校正剩余部分；手动重新转写整段录音后，会把新转写与被替换的转录对照，对整场会议校正一次。

每一轮还会提出专有名词及其误识写法。词典是所有 Session 共享的 `meeting_vocabulary` 存储域，新词先作为候选，在 `correction.confirmAfterMeetings` 场会议中出现、模型高度确定或用户确认后才确认。新的语音识别和整段录音重新转写会读取当前已确认词条。手动确认的词条适用于任何文字和大小写，自动确认的词条含大写字母、数字或多个单词时可作为识别提示。会议期间发送的识别提示变更记录为 `meeting/vocabulary`。在同一场会议中，模型高度确定的名称误识可在更早的行里替换，记录为带 `backfill` 标记的 `meeting/corrected`。

<a id="private-meeting-assistance"></a>
### 私人会议辅助

录音期间或打开「协助」时，观察模式每五分钟更新同一个 Session 的背景 Note。正在录音或有协助查看者连接时，对话回合完成也会请求更新。即时模式暂停 Note 自动更新，并继续从新发言中识别问题。两种模式都允许手动保存和重新生成。保存会取消进行中的推理，后续回答使用新 Note 版本。返回观察模式会恢复更新，录音结束时也会请求最后一次更新。

显式保存会锁定该 Note：观察模式的每五分钟自动更新和对话回合触发的更新会跳过已锁定的 Note，不会覆盖用户的编辑。显式点击更新即使没有新增源文本也会调用模型，成功后解除锁定，让观察模式的自动更新在下一次保存之前恢复生效。

助手按发言人和通道合并相邻的最终片段，默认保留最近十二个话轮。即时模式根据其他参会者的话轮识别问题，切换会议内的标签页时照常运行。辅助请求优先使用独立的辅助模型和推理等级，其次使用用户设置中的 `meeting-assistant.defaultModel`。两者都未配置时，即时应答通过可用的 DeepSeek 渠道使用 DeepSeek-V4.1-Flash，观察辅助跟随对话模型。切换辅助模型写入 `meeting-assistant/model`，不会写入 `model/selection` 或改变全局对话默认值；null 恢复辅助默认值。辅助页单独显示这项选择，区别于输入框菜单。进行中的请求保留已确定的模型，后续请求读取新选择。模型先返回 `wait`、`silent` 或问题；独立的流式请求再结合冻结 Note 和最近实际发言回答新问题。回答用一两句简短的第一人称话语，让用户可以直接对通话者说出，不包含指导或解释，并跟随最近对方发言的中文或英文。问题出现实质变化时取消旧回答。录音结束后，助手会处理完最后的发言。

Host 将已提交 Note、模式变更、已结束的私人回答和完整模型请求输入及所选推理等级记录为独立事件，不混入转录事件。浏览器查看者共用一条权威状态流。[辅助运行时](src/assistant-runtime.ts)负责取消和冻结版本；[模型适配器](src/assistant-llm.ts)负责请求验证与超时。

可选设置节接收提供方、模型和推理等级，不改变普通对话行为：

```yaml
meeting-assistant:
  defaultModel:
    provider: xai
    model: grok-4.3
    reasoningEffort: off
```

指定的提供方必须已配置。默认值是一项偏好，不锁定模型；每场会议都可以覆盖选择或恢复默认。

### 客户端半体

即使停止操作的单次响应延迟，Host 跟随流的终止帧也会结束客户端的停止中状态。之后到达的非终止帧不能重新打开同一场已停止会议；等待新会议启动时会忽略上一场会议的帧。

`ctx.meetings.view(sessionId)` 返回该 Session 的 `MeetingView`：一个可观察状态（`phase`、`connected`、`environment`、`info`、`partials`、`uplinks`、`error`、`issue`），用于可重连跟随流的 `mount()`，以及 `loadEnvironment()`、`start(request)`、`stop()`、`send(source, pcm16)` 和 `reconnect()`。`start` 为每个启用的来源打开一个 `AudioUplinkSocket`，并在会议仍在录制时重新打开被 Host 断开的套接字；套接字关闭或积压时发送的帧会被丢弃，以保持音频实时。

-----

<a id="understand-the-implementation"></a>
## 理解实现

<details>
<summary>实现内部 — 点击展开</summary>

### 源码地图

| 文件 | 角色 |
|---|---|
| [`src/index.ts`](src/index.ts) | `MeetingController`：Remote 方法、每个 Session 的所有者状态、提供方泵、发言人标签、停止原因 |
| [`src/types.ts`](src/types.ts) | 会议标识、帧、投影类型与 `SessionEventMap` 合并 |
| [`src/audio-uplink.ts`](src/audio-uplink.ts) | `/api/meeting.audio` 背后的 ws 服务器及其关闭代码 |
| [`src/recorder.ts`](src/recorder.ts) | 会议目录、每个通道的分段文件、WAV 混音与每个 Session 的录音索引 |
| [`src/projection.ts`](src/projection.ts) | `meeting` 投影折叠与转录渲染器 |
| [`src/correction.ts`](src/correction.ts) | 校正请求文字与回答解析 |
| [`src/correction-runner.ts`](src/correction-runner.ts) | 校正轮次、回补与词典存储 |
| [`src/vocabulary.ts`](src/vocabulary.ts) | 词典存储域、学习与确认规则 |
| [`src/client/model.ts`](src/client/model.ts) | `MeetingView`：跟随流消费与上行生命周期 |
| [`src/client/uplink.ts`](src/client/uplink.ts) | `AudioUplinkSocket` 与上行 URL |
| — | 不发布运行时不变量伴侣；日志是投影和上下文共同派生的唯一来源。 |

### 生命周期

`start` 校验请求、解析提供方、处理悬空的已记录会议、在追加 `meeting/start` 之前打开每一条启用的流，然后为每条流启动一个泵。泵把部分片段交给跟随者、把最终片段交给日志；泵失败会以 `error` 原因停止会议并中止同级流。用户请求的 `stop` 结束流并等待泵，以便记录迟到的最终片段；其他原因则中止流。跟随者在接入时收到快照，之后按 `sequence` 顺序收到每一帧；队列超过 `maxBufferedBytes` 的跟随者会被失败处理并从新的快照重连。

</details>

-----

<a id="further-exploration"></a>
## 延伸阅读

- [会议子系统](../../../docs/subsystems/meeting.zh.md) — 包族概览与记录的事件。
- [dsh-asr](../../asr/asr/README.zh.md) — 提供方接缝。
- [dsh-client-ui-meeting](../../client/ui-meeting/README.zh.md) — 驱动本控制器的浏览器界面。
- [持久化变更记录](../../../docs/persistence-changes/2026-09-21-meeting-events.zh.md) — 对三种事件的确认。

-----

<a id="model-experience"></a>
## 模型体验

### 会议转录上下文

#### 模型看到什么

`meeting:transcript` 运行时上下文为 Session 中每一场至少记录了一段文本的会议渲染一个标题（会议在 Session 中的序号、提供方名称与状态），然后按通道偏移每段一行：`[h:mm:ss] <speaker>: <text>`，其中 `me` 是用户，`S1`、`S2`、… 是其他参会者。在出现第一段文本之前上下文为空。

##### 该字段的逐字文本（如需要）

```markdown
## Meeting transcript
Live transcript of the meetings recorded in this session. `me` is the user; `S1`, `S2`, … are other participants.
```

#### Token 影响

有上限：渲染出的文本从头部裁剪到 `contextMaxChars` 个字符，并以 `[earlier transcript omitted]` 标记记录裁剪。

#### KV Cache 影响

替换式：每当新片段落地时上下文都会重新发送，因此会议进行中发出的请求会使上下文位置之后的前缀失效；在两段之间文本稳定，复用得以保留。

### 转录校正

#### 模型看到什么

校正模型收到固定的 `CORRECTION_SYSTEM` 提示，以及一条包含 `MEMO`、`VOCABULARY`、`TAIL`、编号的 `LINES` 和 `ALTERNATIVE` 的用户消息；它按输入行逐行回答，最后给出带摘要和建议词条的 `UPDATE:`。两者都原样记录在 `meeting/correct-request` 中。

#### Token 影响

每轮有界：约十分钟语音的两个版本加上词典（最多 `correction.maxPromptTerms` 个词），约 4–6k 输入 token；输出上限为 `correction.maxOutputTokens`，在 `low` 推理强度下大部分是推理（十分钟实测约 14k）。

#### KV 缓存影响

不影响对话：校正请求独立于 Session 的模型请求，各轮之间只共享固定的系统提示。

## 已知限制与待办

<a id="known-limitations-and-deferred-work"></a>

- **每场会议两条提供方流** — 麦克风与其他参会者通道分别转录，流时长翻倍；不提供基于能量归属的单条混合流。
- **录音对齐** — 通道按第一帧的到达时间对齐。浏览器在背压下或上行重连期间丢弃的帧不会用静音补齐，因此丢帧后某个通道可能整体提前。单个 WAV 最多约 37 小时。
- **已有会议保留原目录** — Session 的工作目录在创建时固定，因此会议目录出现之前创建的会议仍在原工作区中；它们的录音放在 `<meetingsRoot>/other/`。
- **背景有界** — 摘要使用最近对话文本与最终发言，不建立文件索引。上传文件需先在对话中讨论或总结，不会自动检索其字节内容。源文本窗口有上限，请在锁定前检查 Note。
- **身份与延迟** — 麦克风声纹校验按整段最终片段判断，因此重叠发言会整段归到一方。两次串行模型请求会增加延迟；实际提供方耗时和桌面会议效果需要人工验收。
- **实时状态在 Host 内存中** — Host 重启会在没有 `meeting/stop` 的情况下结束会议；下一次开始时以 `session-closed` 处理。
- **设置按浏览器保存** — 面板中选择的提供方与语言不持久化；部署默认值来自配置。

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护者工作上下文 — 点击展开</summary>

浏览器无法从侧栏把会话切换到会议视图；用户需自行选择视图标签。在 `uiConversation` 上增加一个视图选择动作可以省掉这一次点击。

</details>
