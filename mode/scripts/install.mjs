/**
 * Development install into a profile of the development DSH checkout (or `--dsh <cli>`), after checking that its
 * version satisfies `engines.dsh`. Default: pack a tarball and install it, as users do. `--link`: link this checkout,
 * so a rebuild takes effect after a restart.
 *
 *   node scripts/install.mjs [--profile web] [--link] [--dsh <path to dsh or apps/cli/lib/bin.js>]
 */
import { spawnSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { root, harness, require } from './runtime.mjs'

const { values } = parseArgs({ options: { profile: { type: 'string', default: 'web' }, link: { type: 'boolean', default: false }, dsh: { type: 'string' } }, strict: true })
function run(command, args) { const result = spawnSync(command, args, { stdio: 'inherit' }); if (result.error) throw result.error; if (result.status !== 0) process.exit(result.status ?? 1) }
const cli = values.dsh === undefined ? join(harness, 'apps/cli/lib/bin.js') : resolve(values.dsh)
const dsh = cli.endsWith('.js') ? [process.execPath, [cli]] : [cli, []]
const version = spawnSync(dsh[0], [...dsh[1], '--version'], { encoding: 'utf8' })
if (version.status !== 0) throw new Error(`${cli} --version failed; build DSH first`)
const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
const running = version.stdout.trim()
if (!require('semver').satisfies(running, manifest.engines.dsh, { includePrerelease: true })) throw new Error(`DSH ${running} is outside this plugin's engines.dsh range ${manifest.engines.dsh}`)
let spec
if (values.link) { run(process.execPath, [join(root, 'scripts/build.mjs')]); spec = `link:${root}` }
else { run(process.execPath, [join(root, 'scripts/pack.mjs')]); spec = join(root, 'dist', `dsh-meeting-mode-${manifest.version}.tgz`) }
run(dsh[0], [...dsh[1], 'plugin', '--profile', values.profile, 'add', spec])
console.log(`Meeting mode installed into ${values.profile}. Restart the application (or: node scripts/service.mjs restart).`)
