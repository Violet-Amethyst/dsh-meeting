# dsh-meeting

从旧 DeepSeek Harness 拆出的会议源码，以及适配 **DSH >=0.2.1-rc.2 <0.3.0** 的可安装插件。

`mode/` 包含完整会议界面、后端组合、协议、兼容层、构建与安装脚本。现在可以嵌入当前 Tauri 桌面壳。安装入口：

```sh
cd mode
node scripts/install.mjs --profile web
```

详见 [插件说明](mode/README.md)。`packages/` 保留会议控制器、ASR、声纹和 UI 源码，`support/` 提供旧流跟随器和历史事件名称适配。DSH 源码未改动；插件仍复用它的会话、对话和凭据服务。

本仓库不含本机部署文件 `mode/runtime/background-web.json` 与 LaunchAgent plist，它们带有本机路径和 Tailscale 主机名，只保留在部署机器上。
