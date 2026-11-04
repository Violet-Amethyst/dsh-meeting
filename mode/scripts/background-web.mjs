/** One launchd-owned Web runtime. Keep launch tokens in a private file, never in logs. */
import { spawn } from 'node:child_process'
import { readFile, mkdir, writeFile, rename, unlink } from 'node:fs/promises'
import { dirname } from 'node:path'
import { createInterface } from 'node:readline'

const config = JSON.parse(await readFile(process.argv[2], 'utf8'))
const origin = new URL(config.publicOrigin)
if (origin.protocol !== 'https:' || !origin.hostname.endsWith('.ts.net') || origin.pathname !== '/') throw new Error('Expected a Tailscale HTTPS root')
await mkdir(dirname(config.stateFile), { recursive: true, mode: 0o700 })
await unlink(config.stateFile).catch(error => { if (error.code !== 'ENOENT') throw error })
const child = spawn(config.nodePath, ['--env-file-if-exists=.env', 'apps/cli/lib/bin.js', 'web', '--no-open', '--host', '127.0.0.1', '--port', String(config.port), '--public-url', origin.href, '--trusted-host', origin.host], { cwd: config.harnessRoot, stdio: ['ignore', 'pipe', 'pipe'] })
let writes = Promise.resolve()
for (const stream of [child.stdout, child.stderr]) {
  const lines = createInterface({ input: stream })
  lines.on('line', line => {
    const match = line.match(/dsh web:\s+(https?:\/\/[^\s)]+)/)
    if (match) {
      const advertised = new URL(match[1])
      if (advertised.origin !== origin.origin || advertised.pathname !== '/' || !advertised.searchParams.get('token')) return
      const local = new URL(`http://127.0.0.1:${config.port}/`)
      local.search = advertised.search
      const ipad = new URL(advertised)
      ipad.pathname = '/meeting-app/login'
      writes = writes.then(async () => {
        const staged = config.stateFile + '.staged'
        await writeFile(staged, JSON.stringify({ localUrl: local.href, publicUrl: advertised.href, ipadLoginUrl: ipad.href, publicOrigin: origin.origin, childPid: child.pid, startedAt: Date.now() }), { mode: 0o600 })
        await rename(staged, config.stateFile)
        console.log(`Meeting background ready: ${origin.origin}`)
      }).catch(error => { console.error('Unable to save private connection state:', error.message); child.kill('SIGTERM') })
    } else {
      console.log(line.replace(/([?&]token=)[^\s)]+/g, '$1[redacted]'))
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
