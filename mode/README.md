## iPad 主屏幕应用与共享后台（2026-10-08）

会议插件提供独立的 Web App manifest 和 180/192/512 PNG 图标，沿用桌面 DeepSeek 鲸鱼标识。Safari 登录后，选择分享 → 添加到主屏幕；若出现「作为网页 App 打开」开关则开启。启动地址保持 `/`，不把登录令牌写进 manifest。界面在窄屏收起会议列表和控制栏，通过顶部按钮展开；现场会议在 iPad 上只选择麦克风。不支持浏览器共享音频的平台默认不勾选该来源。

本机 `scripts/background-web.mjs` 由 `com.violetamethyst.dsh-meeting-background` LaunchAgent 管理，运行同一份 DSH web profile，监听 `127.0.0.1:4750`。Tailscale Serve 在私有网络 HTTPS 8443 端口转发到该监听；原有 443 服务保留。`runtime/background-web.json` 和同目录的 LaunchAgent plist 是本机部署配置，需要换成目标机器的路径。后台日志不输出启动登录令牌，连接地址存放在权限为 0600 的 `~/.dsh/runtime/meeting-web/connection.json`。

首次登录使用连接文件中的 `ipadLoginUrl`（`/meeting-app/login?token=…`）。该页面调用原有 `connection.authorizeIndex` 校验启动令牌并签发原 Cookie，返回「登录完成」页面后由用户点「打开会议」进入根目录，避免把外部导航和 Cookie 校验留在同一个 HTTP 重定向链。Cookie 的签名、有效期、HttpOnly、SameSite=Strict 和 API 信任检查均沿用 DSH。无凭据或无效凭据仅显示登录提示，不提供会议访问。二维码只用于首次登录；后台重启后需更新尚未使用的启动链接，已签发的有效 Cookie 可继续使用。

更新后的桌面壳通过 `sharedServerUrlFile` 读取该连接文件，因此桌面与 iPad 共享对话、项目背景和会议记录。退出桌面应用不会结束共享后台。电脑必须保持开机、登录、联网并运行 Tailscale；休眠或关机会使 iPad 失去服务。转写和模型应答需要联网，录音时保持 iPad 网页应用在前台。当前验证了 HTTPS 页面、RPC、iPad 尺寸布局、PWA 元数据和退出桌面后的持续访问；iPad 真机麦克风授权、真实转写和延迟仍需用户验证。

## 对话设置回答风格与文字测试（2026-10-08）

在当前会议的「对话」页发送明确的语言、句数和字数要求，例如「用简单英文回答，最多4句话、60个英文单词」。插件只从用户自己的普通对话解析这些设置；文档、模型回复、转写和引用不能改写设置。协助每次答复都注入保存的设置，切换模型或重启仍保留；补充简单语言要求不会重置已有长度限制。默认回答用两三句短句，最多4句、65个英文单词。长度通过模型指令约束，不截断正在生成的句子。

协助页可展开「文字提问测试（无需录音）」发送问题。它调用正式的会议控制器接口，将文本按 Speaker 2 的提问送入同一个问题识别与回答流程，使用真实所选模型和共享资料，无需启动麦克风或生成录音。音频会议进行中会拒绝文字测试，避免混合两种输入。测试问题和回答进入当前会话，可在清理测试数据时移除。前后端 RPC 描述通过包装文件同步扩展，原生成文件保留。

## 即时应答的背景来源（2026-10-08）

协助模型可单独选择，但背景与当前对话共享。即时应答直接读取当前会话的用户说明、普通对话的可见总结、成功的文件读取/项目工具结果，以及 `write` 成功生成的 Markdown 文件正文。PPT 已提取的文字和 Q&A、路演评审正文可直接进入缓存，不要求先生成右侧笔记。长时间录音不会挤掉对话背景；每次答复都读取最新缓存。附加笔记可手工编辑，仍按原有规则保留。

为保持低延迟，答复时从已准备的资料中选择相关片段，不重复扫描整个项目。未读过的本地文件需要先在对话中读取；附件路径本身不等于附件正文。配置密钥、模型推理和协助私有答复不作为项目事实。对于缺少证据的细节，直接说明边界并回答已知部分，不能用反问代替回答，也不能编造数据。

投影升级至版本 5；旧会话通过原事件重放恢复资料缓存，无需修改日志。`node mode/scripts/test.mjs` 包含无笔记应答、生成文档、长会议、缓存更新及输入预算等回归检查。

# Meeting mode plugin

可安装的会议插件，版本 0.7.3，适配 `engines.dsh` 声明的 DSH 范围（当前 `>=0.2.1-rc.2 <0.3.0`）和当前 Tauri 桌面壳。界面通过公开的 `shell.overlay` 接口接管三栏：会议列表、对话/协助/会议/轨迹四个页签、音频控制及笔记。点击「返回 DSH」可回到普通工作区。启动时默认进入会议模式。

会议控制器、两个 ASR 提供商（xAI、AssemblyAI）、声纹注册表、会议词典与 DeepSeek 校正、会议和协助投影、客户端模型及视图都在插件里。普通对话、轨迹、模型目录、凭据和会话持久化仍复用 DSH 服务；这不是完全独立的应用。没有修改 DSH 源码。

## 当前机器安装

需要 Node 24，以及相邻目录 `../../deepseek-harness` 中已安装并构建、版本落在 `engines.dsh` 范围内的 DSH。构建脚本自动链接 DSH 的服务依赖，并检查每个依赖的版本都在声明范围内，不访问网络；安装脚本先检查 DSH 版本。

```sh
cd mode
node scripts/install.mjs --profile web
```

Tauri 应用实际使用的是 **web** profile；安装到 desktop profile 对这份应用不生效。使用共享后台时，构建或安装新版插件后需要重启上述后台服务；仅重开桌面窗口不会重启后台。

等价的直接 DSH 命令（插件已构建时）：

```sh
cd ../../deepseek-harness
node apps/cli/lib/bin.js plugin --profile web add link:<dsh-meeting 的绝对路径>/mode --offline --config.auto-install-peers=false
```

如果 PATH 中的 `dsh --version` 也在 `engines.dsh` 范围内，可以直接写：

```sh
dsh plugin --profile web add link:<dsh-meeting 的绝对路径>/mode --offline --config.auto-install-peers=false
```

不要用版本不在范围内的旧全局 `dsh` 安装本插件。官方 Electron 桌面配置才使用 `--profile desktop`。

## 升级 DSH 之后

插件只声明 `engines.dsh` 版本范围，DSH 在范围内升级时不用改插件版本。合并上游并 `pnpm install && pnpm run build` 之后：

```sh
node scripts/build.mjs
node scripts/smoke.mjs
node scripts/test.mjs
```

`smoke.mjs` 不启动应用，检查：DSH 版本是否在范围内（用 DSH 自己的启动规则判断）、后端用到的每个 DSH 导出是否还在、前端用到的每个成员是否还在 DSH 类型里、注入的前端服务包是否还在、`persistBatch` 是否还在，以及 `lib/host.js` 能否加载。失败时会列出具体哪一项坏了。通过后重启后台服务。DSH 升到 0.3 时范围不再覆盖，必须先跑 `smoke.mjs`，确认没问题再放宽 `engines.dsh`。

## 构建与验证

```sh
node scripts/build.mjs
node scripts/test.mjs
node scripts/smoke.mjs
```

`lib/host.js` 为会议后端；`lib/client.js` 为 DSH 客户端加载器格式；`lib/remote.js` 和 `lib/typert.js` 提供两端协议。旧的占位版代码保存在 `legacy/`，不参与构建或加载。

回归测试覆盖：新会议事件的可忽略存储标记、Cordis 内部批量持久化路径、卸载恢复、V3→V4 的 `plugin:` 事件映射、会议转写及协助笔记/模型的重放。实际 UI 已验证四页签、笔记保存、模型切换与服务重启后恢复，并恢复旧「会议 9月28日 14:39」。本次未录制或上传真实音频，未验证 ASR 服务的实时识别。

## 兼容边界

0.2.1 的公开 Session append 接口不能给插件事件设置 `ignorable`。插件因此适配该版本 JSONL 提供者的 `persistBatch`，只给会议事件的存储副本加标记，保留冻结的实时事件。缺少该提供者时加载会明确失败。这是一个受版本约束的内部接口，升级 DSH 版本时必须重新验证；它不是通用跨版本扩展机制。

历史 V3 事件经 DSH 迁移后带 `plugin:` 前缀，会议插件在读取时还原名称，保留顺序和时间坐标。会议投影版本已递增，避免沿用未识别旧事件的缓存。

本次还修复此前改动的三份 V3 日志的 Zstandard 分块：第一块仅包含会话头，其余块包含原有事件。解压字节保持一致；原 `.bak-before-ignorable` 备份仍在，另有 `.bak-before-framing` 备份。打开旧会话时 DSH 会正常创建 V4 后继文件，V3 原文件仍保留。

音频采集使用既有浏览器/Tauri 原生桥，凭据经 DSH credential 服务读取；「开始会议」会按选中的识别服务连接 ASR。默认提供商是 xAI，可在右栏改选 AssemblyAI；「校准服务」选择整段重新转写所用的提供方。声纹注册表已接入；声纹识别仍需要另配提供商。
# 发言人归属

麦克风来源和耳机状态不再自动证明发言人是用户。没有可用的已注册声纹校验时，新发言统一进入对方提问流程，按转写服务的说话人标签显示为 Speaker 1、Speaker 2 等。服务没有提供不同标签时保持同一编号，不推测实名身份。只有已注册声纹的成功比对结果才能标为「我」；校验尚未完成的临时转写不标为「我」。

当前打包版本暂未加载 CAM++ 提供者，因此即使旧声纹文件仍在，也先把所有新发言当作对方。已有会议记录保留当时的原始标签；更改仅对重启后台后的新采集生效。
