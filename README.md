# dsh-meeting

从旧 DeepSeek Harness 拆出的会议源码，以及适配 **DSH >=0.2.1-rc.2 <0.3.0** 的可安装插件。

`mode/` 包含完整会议界面、后端组合、协议、兼容层、构建、打包与后台服务脚本，可以嵌入当前 Tauri 桌面壳。任何版本在范围内的 DSH 都可以安装：

```sh
dsh plugin --profile web add ./dsh-meeting-mode-0.8.0.tgz
```

详见 [插件说明](mode/README.md) 与 [便携安装设计](notes/2026-11-09-portable-install.md)。`packages/` 保留会议控制器、ASR、声纹和 UI 源码，`support/` 提供旧流跟随器和历史事件名称适配。DSH 源码未改动；插件仍复用它的会话、对话和凭据服务。

本仓库不含任何本机路径。可选的共享后台由 `mode/scripts/service.mjs install` 在安装机器上生成，`uninstall` 删除。
