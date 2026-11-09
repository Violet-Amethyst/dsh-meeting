/**
 * Build, then write the installable tarball `dist/dsh-meeting-mode-<version>.tgz`. The tarball holds the prebuilt
 * bundles, the bundle patch and the service scripts; DSH peers come from the installation that loads it.
 */
import { spawnSync } from 'node:child_process'
import { mkdir, readFile } from 'node:fs/promises'
import { delimiter, dirname, join } from 'node:path'
import { root } from './runtime.mjs'

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: 'inherit', ...options })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}
run(process.execPath, [join(root, 'scripts/build.mjs')])
await mkdir(join(root, 'dist'), { recursive: true })
// npm ships with Node; put this Node's directory first so its own npm runs.
const env = { ...process.env, PATH: [dirname(process.execPath), process.env.PATH].join(delimiter) }
run('npm', ['pack', '--pack-destination', join(root, 'dist'), '--silent'], { cwd: root, env, shell: process.platform === 'win32' })
const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
console.log(`Install with: dsh plugin --profile web add ${join(root, 'dist', `dsh-meeting-mode-${version}.tgz`)}`)
