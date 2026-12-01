<h1 align="center">
  <img src="docs/assets/meeting-crew-cover.png" alt="Meeting Crew · AI 会议助手，适用于 DeepSeek Harness">
</h1>

<p align="center">
  实时转写并区分说话人，会中向 AI 提问，会后查看纪要。
  <br>
  Live transcription, in-meeting AI assistance, and meeting summaries for DeepSeek Harness.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-307552?style=flat" alt="MIT 许可证"></a>
  <a href="https://github.com/Violet-Amethyst/meeting-crew/releases/tag/v0.8.1"><img src="https://img.shields.io/badge/Release-v0.8.1%20Preview-405da2?style=flat&amp;logo=github" alt="v0.8.1 公开预览版"></a>
  <a href="#安装"><img src="https://img.shields.io/badge/DSH%20Web-0.2.2--rc.5-545f8d?style=flat" alt="已验证 DSH Web 0.2.2-rc.5"></a>
  <a href="mode/README.en.md#english-and-chinese"><img src="https://img.shields.io/badge/Language-EN%20%2F%20ZH-307552?style=flat" alt="支持中英文"></a>
</p>

<p align="center">
  <a href="#安装"><strong>快速安装</strong></a> ·
  <a href="#首次配置">首次配置</a> ·
  <a href="#功能预览">功能预览</a> ·
  <a href="https://github.com/Violet-Amethyst/meeting-crew/issues">问题反馈</a> ·
  <a href="mode/README.en.md">English</a>
</p>

## 安装

### 让 Agent 代装

在 DeepSeek Harness 的普通对话中，把下方指令发给能够在 **Harness 所在电脑上运行终端命令** 的 Agent。只有聊天功能的 DeepSeek 网页可以提供安装指导，执行安装时请使用本机终端。如果还没给 Harness 接入模型，先完成 [DeepSeek API Key 配置](#2-在-harness-配置-deepseek-api-key)。

```text
请把 Meeting Crew 安装到当前 DeepSeek Harness 的 Web 配置。先运行 dsh --version 确认宿主版本。
如果需要权限，请先提示我审批。使用以下命令安装：

dsh plugin --profile web add https://github.com/Violet-Amethyst/meeting-crew/releases/download/v0.8.1/dsh-meeting-mode-0.8.1.tgz

安装后确认插件已加入 Web 配置，并告诉我如何重启 Harness、从侧边栏打开「会议模式」。
```

### 用终端安装

在运行 DeepSeek Harness 的电脑上执行。

```sh
dsh plugin --profile web add https://github.com/Violet-Amethyst/meeting-crew/releases/download/v0.8.1/dsh-meeting-mode-0.8.1.tgz
```

重启 DeepSeek Harness，从侧边栏打开「会议模式」。公开预览版建议使用 DSH Web `0.2.2-rc.5`。上一版在 `0.2.3-alpha.3` 验证了安装和会议入口。[下载预览版与版本说明](https://github.com/Violet-Amethyst/meeting-crew/releases/tag/v0.8.1)

## 首次配置

### 1. 配置语音转写厂商

在「会议模式」点「新建会议」，从右侧「识别服务」选一家厂商。按弹窗指引去厂商控制台获取凭据，回到同一个窗口填写并点「保存并启用」。下图以 xAI 为例。[各家需要的凭据](mode/README.md#云服务配置)

![在会议控制中选择语音识别服务，再把厂商凭据填入语音服务设置弹窗](docs/assets/setup-speech.png)

### 2. 在 Harness 配置 DeepSeek API Key

在 [DeepSeek 开放平台](https://platform.deepseek.com/api_keys) 创建自己的 API Key。回到 DeepSeek Harness 的普通工作区，从左下角账户菜单进入「设置 → 模型」，在「DeepSeek（deepseek-official）」卡片填入密钥并保存。用 Harness 的普通对话发一条短消息确认模型可用。Meeting Crew 的「协助」和「总结」会使用 Harness 配置的模型。[Harness 官方配置说明](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/guide/providers.md)

![在 DeepSeek Harness 的模型设置中填写并保存自己的 DeepSeek API Key](docs/assets/setup-deepseek.png)

配置完成后，勾选麦克风或系统音频，选好语言，点「开始会议」。在「会议」看转写，在「协助」看回复建议，结束后到「总结」查看纪要。WAV 录音和 TXT 转写可以从「会议」下载。

## 功能预览

<p align="center">
  <a href="mode/assets/screenshots/meeting-split.png"><img src="mode/assets/screenshots/meeting-split.png" width="48%" alt="上屏显示按说话人分色的会议转写，下屏可向 AI 提问"></a>
  <a href="mode/assets/screenshots/meeting-summary.png"><img src="mode/assets/screenshots/meeting-summary.png" width="48%" alt="会议纪要显示主要讨论内容和待办事项"></a>
  <br>
  <a href="mode/assets/screenshots/meeting-split.png">上下分屏</a> ·
  <a href="mode/assets/screenshots/meeting-summary.png">会议纪要</a> ·
  <a href="mode/assets/screenshots/meeting-transcript.png">完整转写界面</a> ·
  <a href="mode/assets/screenshots/provider-setup.png">语音服务配置</a>
  <br>
  <sub>截图使用虚构会议内容。</sub>
</p>

- **分屏协助。** 一边读转写，一边与 AI 对话。拖动中间的分隔条可调整高度，双击恢复等分。
- **中英文。** 界面跟随 Harness 的显示语言，转写和新生成的纪要可按会议语种使用中文或英文。[语言说明](mode/README.md#中英文支持)
- **识别与校准。** 两项服务可分别选择。插件提供 xAI、AssemblyAI、网易有道智云、阿里云百炼、腾讯云和火山引擎豆包语音的配置入口。[云服务配置](mode/README.md#云服务配置)
- **词典与用量。** 已确认的术语可供支持词汇提示的服务使用。「轨迹」和「会议控制」显示单场与累计用量，费用按公开费率估算。

## 数据与凭据

会议转写和录音保存在本地。音频会发送到所选语音服务，使用协助或生成纪要时，相关文本会发送到所选模型服务。API Key 保存在 DSH 凭据库。

## 开发与部署

`mode/` 是可安装插件，`packages/` 包含会议界面、转写适配、声纹和控制器源码。[插件文档](mode/README.md) · [便携安装设计](notes/2026-11-09-portable-install.md) · [MIT 许可证](LICENSE)

反馈问题时，欢迎附上 DSH 版本、操作系统、语音厂商和复现步骤。可用虚构音频或转写演示。[GitHub Issues](https://github.com/Violet-Amethyst/meeting-crew/issues)
