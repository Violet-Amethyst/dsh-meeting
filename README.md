<h1 align="center">
  <img src="docs/assets/meeting-crew-cover.png" alt="Meeting Crew · AI 会议助手，适用于 DeepSeek Harness">
</h1>

<p align="center">
  实时转写并区分说话人，会中向 AI 提问，会后查看纪要。
  <br>
  Live transcription, in-meeting AI assistance, and meeting summaries for DeepSeek Harness.
</p>

<p align="center">
  <a href="#安装"><strong>快速安装</strong></a> ·
  <a href="#第一次开会">第一次开会</a> ·
  <a href="#功能预览">功能预览</a> ·
  <a href="https://github.com/Violet-Amethyst/dsh-meeting/issues">问题反馈</a>
</p>

## 安装

使用 DeepSeek Harness 的 `dsh` 命令，将 Meeting Crew 安装到 Web 配置。

```sh
dsh plugin --profile web add https://github.com/Violet-Amethyst/dsh-meeting/releases/download/v0.8.0/dsh-meeting-mode-0.8.0.tgz
```

重启当前 DSH 配置，从侧边栏打开「会议模式」。公开预览版建议使用 DSH Web `0.2.2-rc.5`。`0.2.3-alpha.3` 已验证安装和会议入口，历史转写和识别服务仍在验证中。[下载预览版与版本说明](https://github.com/Violet-Amethyst/dsh-meeting/releases/tag/v0.8.0)

## 第一次开会

1. **配置服务。** 点「新建会议」，在「识别服务」选一家厂商。按界面指引开通服务，再填写自己的凭据并点「保存并启用」。
2. **开始转写。** 勾选麦克风或系统音频，选一个识别服务支持的语言，再点「开始会议」。到「会议」看转写，到「协助」看回复建议。
3. **回看和导出。** 结束会议后，到「总结」查看纪要。到「会议」下载 WAV 录音和 TXT 转写，或使用已配置的「校准服务」重新转写录音。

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
- **识别与校准。** 两项服务可分别选择。插件提供 xAI、AssemblyAI、网易有道智云、阿里云百炼、腾讯云和火山引擎豆包语音的配置入口。[云服务配置](mode/README.md#云服务配置)
- **词典与用量。** 已确认的术语可供支持词汇提示的服务使用。「轨迹」和「会议控制」显示单场与累计用量，费用按公开费率估算。

## 数据与凭据

会议转写和录音保存在本地。音频会发送到所选语音服务，使用协助或生成纪要时，相关文本会发送到所选模型服务。API Key 保存在 DSH 凭据库。

## 开发与部署

`mode/` 是可安装插件，`packages/` 包含会议界面、转写适配、声纹和控制器源码。[插件文档](mode/README.md) · [便携安装设计](notes/2026-11-09-portable-install.md) · [MIT 许可证](LICENSE)

反馈问题时，欢迎附上 DSH 版本、操作系统、语音厂商和复现步骤。可用虚构音频或转写演示。[GitHub Issues](https://github.com/Violet-Amethyst/dsh-meeting/issues)
