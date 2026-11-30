# DSH Meeting · 会议模式

DSH Meeting 是面向 DeepSeek Harness 的社区会议插件。它实时转写会议、按说话人整理发言，在会中提供回复建议，并在会后生成纪要。

A DeepSeek Harness plugin for live meeting transcription, speaker labels, in-meeting reply suggestions, and meeting summaries.

![DSH Meeting 会议界面，示例数据展示按说话人分色和带时间戳的转写](mode/assets/screenshots/meeting-transcript.png)

*示例会议使用虚构内容。* [查看上下分屏](mode/assets/screenshots/meeting-split.png) · [查看会议纪要](mode/assets/screenshots/meeting-summary.png) · [查看语音服务配置](mode/assets/screenshots/provider-setup.png)

## 安装

在 DeepSeek Harness 的 Web 配置中安装预构建包：

```sh
dsh plugin --profile web add https://github.com/Violet-Amethyst/dsh-meeting/releases/download/v0.8.0/dsh-meeting-mode-0.8.0.tgz
```

首次从命令行安装后，重新启动当前 DSH 配置，从侧边栏打开「会议模式」。首发预览请使用 DSH Web `0.2.2-rc.5`。`0.2.3-alpha.3` 已验证安装和会议入口，历史转写和识别服务仍在验证中。[安装包和版本说明](https://github.com/Violet-Amethyst/dsh-meeting/releases/tag/v0.8.0)

## 第一次开会

1. 点「新建会议」。在右侧「识别服务」选择厂商，通过界面提供的链接开通服务。回到会议模式，填写厂商凭据并点击「保存并启用」。
2. 勾选麦克风，选择当前识别服务支持的语言。系统音频可按设备和浏览器的共享能力开启。
3. 点「开始会议」，说几句后到「会议」页查看转写。有需要时打开「协助」查看回复建议。
4. 结束会议后，在「总结」查看自动生成的纪要。有转写但尚未生成纪要的旧会议可点「生成总结」。在「会议」页可以下载 WAV 录音和 TXT 转写，也可用配置好的「校准服务」重新转写。

点击「上下分屏」可以一边读转写，一边与 AI 对话。拖动中间的分隔条可调整高度，双击恢复等分。

识别与校准可分别选择服务商。插件提供 xAI、AssemblyAI、网易有道智云、阿里云百炼、腾讯云和火山引擎豆包语音的配置入口。各家所需的凭据和开通项目见 [云服务配置](mode/README.md#云服务配置)。

## 词典与用量

- 「词典」在多场会议间共享。已确认的公司名、缩写或术语可供支持词汇提示的语音服务使用。
- 「轨迹」和「会议控制」显示单场和累计用量。费用按公开费率估算，实际金额以服务商账单为准。

音频发送到所选语音服务。使用协助或生成纪要时，相关文本发送到所选模型服务。密钥通过「管理 API Key」录入并保存到 DSH 凭据库。

## 开发与部署

`mode/` 是可安装插件，`packages/` 包含会议界面、转写适配、声纹和控制器源码。开发安装、卸载、构建和可选共享后台见 [插件文档](mode/README.md)，架构见 [便携安装设计](notes/2026-11-09-portable-install.md)。

欢迎提交复现步骤、宿主版本、操作系统和语音厂商。可用虚构音频或转写演示问题。[GitHub Issues](https://github.com/Violet-Amethyst/dsh-meeting/issues)
