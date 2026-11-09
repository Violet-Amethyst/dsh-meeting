/**
 * Shared meeting Web server: runs `dsh --profile <name>` with the options in a `service.json` written by
 * `service.mjs install`, and keeps its launch URL in a private connection file instead of the log.
 *
 * `service.mjs install` copies this file next to `service.json`, so it imports Node built-ins only. It runs on whatever
 * Node started it; `dsh` is the recorded absolute path or, for a bare name, the first match on `PATH` at each start.
 */
import { spawn } from 'node:child_process'
import { accessSync, constants, readFileSync, realpathSync, statSync } from 'node:fs'
import { readFile, mkdir, writeFile, rename, unlink } from 'node:fs/promises'
import { delimiter, dirname, isAbsolute, join } from 'node:path'
import { createInterface } from 'node:readline'

const config = JSON.parse(await readFile(process.argv[2], 'utf8'))
const nodeDir = dirname(process.execPath)
// Node subprocesses of the profile (for example MCP servers with `command: node`) use the Node this service runs on.
const path = [nodeDir, ...(process.env.PATH ?? '').split(delimiter).filter(Boolean)].join(delimiter)

/** @returns the first executable file named `name` on `path`, or undefined. */
function onPath(name) {
  const suffixes = process.platform === 'win32' ? ['.cmd', '.exe', ''] : ['']
  for (const dir of path.split(delimiter)) {
    for (const suffix of suffixes) {
      const candidate = join(dir, name + suffix)
      try { if (statSync(candidate).isFile()) { accessSync(candidate, constants.X_OK); return candidate } }
      catch (error) { if (error.code !== 'ENOENT' && error.code !== 'EACCES' && error.code !== 'ENOTDIR') throw error }
    }
  }
  return undefined
}

const dsh = isAbsolute(config.dsh) ? config.dsh : onPath(config.dsh)
if (dsh === undefined) {
  console.error(`dsh-meeting-mode: cannot find "${config.dsh}" on PATH (${path}); reinstall DSH or run service.mjs install --dsh <path>`)
  process.exit(78)
}
const script = realpathSync(dsh)
// A Node script runs on this Node directly; anything else (a shell shim, a native launcher) is executed as is.
const nodeScript = /\.[cm]?js$/u.test(script) || /^#!.*\bnode\b/u.test(readFileSync(script, 'utf8').slice(0, 200).split('\n')[0])
const local = new URL(`http://${config.host.includes(':') ? `[${config.host}]` : config.host}:${config.port}/`)
const origin = config.publicUrl === null ? null : new URL(config.publicUrl)
const appArgs = ['--profile', config.profile, '--no-open', '--host', config.host, '--port', String(config.port)]
if (origin !== null) appArgs.push('--public-url', origin.href, '--trusted-host', origin.host)
for (const host of config.trustedHosts) appArgs.push('--trusted-host', host)
const [command, args] = nodeScript ? [process.execPath, [script, ...appArgs]] : [dsh, appArgs]
console.log(`Meeting background starting: node ${process.version} (${process.execPath}), dsh ${script}, profile ${config.profile}`)

await mkdir(dirname(config.stateFile), { recursive: true, mode: 0o700 })
await unlink(config.stateFile).catch(error => { if (error.code !== 'ENOENT') throw error })
const child = spawn(command, args, {
  cwd: config.cwd,
  env: { ...process.env, PATH: path, DSH_HOME: config.dshHome },
  stdio: ['ignore', 'pipe', 'pipe'],
})
let writes = Promise.resolve()
for (const stream of [child.stdout, child.stderr]) {
  const lines = createInterface({ input: stream })
  lines.on('line', line => {
    const match = line.match(/dsh web:\s+(https?:\/\/[^\s)]+)/u)
    if (match) {
      const advertised = new URL(match[1])
      if ((origin !== null && advertised.origin !== origin.origin) || advertised.pathname !== '/' || !advertised.searchParams.get('token')) return
      const localUrl = new URL(local)
      localUrl.search = advertised.search
      const ipad = new URL(advertised)
      ipad.pathname = '/meeting-app/login'
      writes = writes.then(async () => {
        const staged = config.stateFile + '.staged'
        await writeFile(staged, JSON.stringify({ localUrl: localUrl.href, publicUrl: advertised.href, ipadLoginUrl: ipad.href, publicOrigin: advertised.origin, childPid: child.pid, startedAt: Date.now() }), { mode: 0o600 })
        await rename(staged, config.stateFile)
        console.log(`Meeting background ready: ${advertised.origin}`)
      }).catch(error => { console.error('Unable to save private connection state:', error.message); child.kill('SIGTERM') })
    } else {
      console.log(line.replace(/([?&]token=)[^\s)]+/gu, '$1[redacted]'))
    }
  })
}
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => child.kill(signal))
child.on('error', error => { console.error('Unable to start background:', error.message); process.exitCode = 1 })
child.on('exit', async code => {
  await writes
  await unlink(config.stateFile).catch(error => { if (error.code !== 'ENOENT') throw error })
  process.exitCode = code ?? 0
})
