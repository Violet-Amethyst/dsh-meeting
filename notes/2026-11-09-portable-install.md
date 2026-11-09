# Portable install and optional background service

Status: implemented in dsh-meeting-mode 0.8.0.

## Problem

Up to 0.7.3 meeting mode only ran on the machine that built it:

| Item | Machine-specific part | Effect |
|---|---|---|
| LaunchAgent `com.violetamethyst.dsh-meeting-background.plist` | Absolute `…/mise/installs/node/24.19.0/bin/node`, checkout paths, home paths | Removing Node 24.19.0 stops the shared server; the plist was hand-written and had no uninstall |
| `mode/runtime/background-web.json` | `nodePath` (same Node), `harnessRoot`, a tailnet host name | The runner refused any public origin that was not `*.ts.net` |
| `scripts/background-web.mjs` | Ran `node --env-file-if-exists=.env apps/cli/lib/bin.js web` inside a source checkout | Only a source checkout could serve; npm `dsh` users could not |
| `scripts/runtime.mjs` | Defaulted the DSH checkout to the sibling `../../deepseek-harness-0.2.2` | Build, test and smoke only worked with that directory layout |
| `scripts/install.mjs` | Always installed with `link:` from the sibling checkout's CLI | No artifact another user could install |
| `mode/node_modules/@deepseek-ai/*` | Symlinks into one checkout; a moved checkout made `linkRuntimePeers` throw | Every DSH move needed manual unlinking |

Items that were already portable and stay unchanged:

- The built bundles. `lib/host.js` imports only the eleven declared peers; the checkout paths in it are esbuild module keys, not runtime lookups.
- Data locations. Meetings and sessions use `resolveDshHome()` (`$DSH_HOME`, default `~/.dsh`).
- Cloud ASR. xAI and AssemblyAI keys are credential references (`XAI_API_KEY`, `ASSEMBLYAI_API_KEY`) read through the DSH credential service, so users supply them through DSH's `.env` layers or credential store. The xAI management key and team id are optional and live in the user's own profile patch. The CAM++ local voiceprint provider is not bundled, so the plugin needs no local model or native addon.

## Decision

### The plugin installs as an ordinary DSH bundle

`dsh-meeting-mode` is a self-contained bundle package (`dsh.bundle.patch`, `engines.dsh`, prebuilt `lib/`). A user installs it with DSH's own command into any profile, with any DSH whose version satisfies `engines.dsh`:

```sh
dsh plugin --profile web add ./dsh-meeting-mode-0.8.0.tgz
dsh plugin --profile web remove dsh-meeting-mode
```

The tarball comes from `node scripts/pack.mjs`. Its peers (`@deepseek-ai/cordis`, `dsh-llm`, …) are not installed into the profile: DSH profiles set `autoInstallPeers: false`, and the launcher's runtime resolution serves declared peers from the running installation. The tarball therefore carries no copy of DSH and no path to one. A `link:` install of the source checkout stays available for development (`install.mjs --link`).

### Runtime and paths are resolved, never recorded as a Node version

- **DSH**: the service records the `dsh` command the installer used. When that command lives inside a version-specific Node directory (mise `installs/node/<v>`, nvm `versions/node/<v>`, Homebrew `Cellar/node/<v>`), the installer records the bare name `dsh` instead and the runner finds it on `PATH` at each start.
- **Node**: the LaunchAgent starts `/bin/sh run.sh`. `run.sh` finds `node` at every start: an explicit `--node` pin (stored as `DSH_MEETING_NODE` in the plist) if the user chose one, else `PATH` extended with version-manager shims (mise, asdf, Volta) and Homebrew. mise's shim resolves the globally selected version, so `mise use -g node@24.22.2` takes effect on the next restart.
- **Node subprocesses**: the runner prepends the directory of the Node it runs on to the child's `PATH`, so MCP servers configured with `command: node` use the same Node.
- **Build-time checkout**: development scripts read `DSH_HARNESS_ROOT`, else the git-ignored one-line file `mode/.dsh-harness-root`, else fail with both options named. `linkRuntimePeers` re-points its own symlinks when the checkout changes and refuses only non-symlink entries.

### The background service is optional and fully owned by an installer

Meeting mode works in a normal `dsh --profile web` session. The shared background server (used by the iPad home-screen app and the Tauri shell) is an add-on managed by `scripts/service.mjs`, which ships inside the package:

| Command | Effect |
|---|---|
| `service.mjs install [options]` | Writes `$DSH_HOME/runtime/meeting-web/{service.json,run.sh,background-web.mjs}` and, on macOS, `~/Library/LaunchAgents/<label>.plist`, then bootstraps it |
| `service.mjs uninstall` | Boots the job out and deletes exactly the files listed in `service.json`'s `owned` list, then the directory if empty |
| `service.mjs status` / `restart` | Show the resolved Node, DSH and job state / restart the job |
| `service.mjs run` | Run the same runner in the foreground (Linux, Windows, or debugging) |

The runner is copied out of the package, so upgrading or removing the plugin package never leaves launchd pointing at a deleted path; `uninstall` is still the documented first step before `dsh plugin remove`. The default label is `dsh-meeting-mode.background`; a non-default `$DSH_HOME` adds a short hash of that path, so a test home never collides with the real service. The connection file stays at `$DSH_HOME/runtime/meeting-web/connection.json` (mode 0600), which the Tauri shell already reads.

The runner launches the profile through the `dsh` CLI (`dsh --profile <name> --no-open --host … --port …`), the only supported way to start a DSH app. `--public-url` is optional; without it the service listens locally only. When present it must be an `http(s)` root and its authority is added as a trusted host. The Tailscale-only check is removed because Tailscale Serve is one of several valid HTTPS fronts.

Only macOS launchd is generated. Other platforms use `service.mjs run` under their own supervisor; a systemd unit is not generated because it cannot be verified here.

## Rejected

- **Pinning the resolved Node at install time** (the old design). Any Node upgrade removes the path.
- **Recording the login shell's `PATH`**. `mise activate` puts `installs/node/<v>/bin` on `PATH`, so the recorded value pins a version again.
- **Running the runner from the installed package path**. `node_modules/.pnpm/<name>@<spec>/…` changes on every plugin upgrade, and `dsh plugin remove` would leave a looping job.
- **Shipping a package `bin`**. DSH forbids package bins as application launchers; the service starts the app only through `dsh`.

## Compatibility

Existing data (`$DSH_HOME/meetings`, sessions, connection file location) is untouched. The 0.7.3 hand-written LaunchAgent is replaced by migrating its settings into `service.mjs install` options; `install --replace <old-label>` boots the old job out and moves its plist into `$DSH_HOME/runtime/meeting-web/replaced/`.
