/**
 * Check the built plugin against the development DSH checkout (`DSH_HARNESS_ROOT` or `.dsh-harness-root`) without starting the app: the version range, every DSH
 * export the Host and Client bundles use, the injected Client services, the persistence adapter, and the Host entry.
 * Run after `pnpm run build` in DSH and `node scripts/build.mjs` here; a failure names what an upgrade broke.
 */
import { readFile, readdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
import { root, harness, linkRuntimePeers, workspacePackages } from './runtime.mjs'

const failures = []
const fail = message => { failures.push(message) }
const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
const workspace = await workspacePackages()
const packageDir = (name) => {
  const path = workspace.get(name)
  if (path === undefined) throw new Error(`${name} is not a DSH package`)
  return dirname(path)
}
// The Host bundle resolves DSH packages through the peer links in this plugin's node_modules.
const pluginRequire = createRequire(join(root, 'package.json'))

// 1. The checkout's DSH version satisfies the declared range, judged by DSH's own startup rule.
const appBoot = await import(pathToFileURL(join(harness, 'packages/boot/app-boot/lib/index.js')).href)
const runtimeVersion = appBoot.getDshRuntimeVersion()
const compatibility = appBoot.evaluatePluginCompatibility(manifest, {}, runtimeVersion)
if (compatibility !== undefined) fail(`DSH ${runtimeVersion} does not satisfy ${JSON.stringify(compatibility.requirements)}`)

// 2. Every named import the Host bundle takes from DSH still exists.
await linkRuntimePeers()
const host = await readFile(join(root, 'lib/host.js'), 'utf8')
const hostImports = new Map()
for (const match of host.matchAll(/^import\s+(?:(\w+)\s*,?\s*)?(?:\{([^}]*)\})?\s*from\s+"(@deepseek-ai\/[^"]+)";/gmu)) {
  const names = hostImports.get(match[3]) ?? new Set()
  if (match[1] !== undefined) names.add('default')
  for (const part of (match[2] ?? '').split(',')) { const name = part.trim().split(/\s+as\s+/u)[0]; if (name) names.add(name) }
  hostImports.set(match[3], names)
}
for (const [name, names] of hostImports) {
  let module
  try { module = await import(pathToFileURL(pluginRequire.resolve(name)).href) }
  catch (error) { fail(`Host import ${name} cannot load: ${error.message}`); continue }
  for (const exported of names) if (!(exported in module)) fail(`Host import ${name} no longer exports ${exported}`)
}

// 3. Every member the Client bundle reads from a DSH package is still declared in that package's types.
const client = await readFile(join(root, 'lib/client.js'), 'utf8')
const aliases = new Map([...client.matchAll(/var (import_\w+) = (?:__toESM\()?require\("(@deepseek-ai\/[^"]+)"\)/gu)].map(match => [match[1], match[2]]))
const clientMembers = new Map()
for (const [alias, name] of aliases) {
  const members = clientMembers.get(name) ?? new Set()
  for (const match of client.matchAll(new RegExp(`\\b${alias}\\.(\\w+)`, 'gu'))) members.add(match[1])
  clientMembers.set(name, members)
}
async function declarations(dir) {
  const texts = []
  for (const entry of await readdir(dir, { withFileTypes: true, recursive: true })) {
    if (entry.isFile() && entry.name.endsWith('.d.ts')) texts.push(await readFile(join(entry.parentPath, entry.name), 'utf8'))
  }
  return texts.join('\n')
}
for (const [name, members] of clientMembers) {
  if (name === '@deepseek-ai/cordis') continue
  let types
  try { types = await declarations(join(packageDir(name), 'lib/types')) }
  catch (error) { fail(`Client import ${name} has no built types: ${error.message}`); continue }
  for (const member of members) if (!new RegExp(`\\b${member}\\b`, 'u').test(types)) fail(`Client import ${name} no longer declares ${member}`)
}

// 4. Every Client service the bundle injects is still a DSH package.
for (const name of manifest.dsh.client.inject) {
  try { packageDir(name) } catch { fail(`Injected Client package ${name} is missing from DSH`) }
}

// 5. The JSONL persistence adapter the plugin wraps still has the entry point it patches.
const jsonl = await readFile(join(harness, 'packages/session/session-persistence-jsonl/lib/index.js'), 'utf8').catch(() => '')
if (!jsonl.includes('persistBatch')) fail('The JSONL persistence provider no longer has persistBatch; mode/src/persistence.ts must change')

// 6. The Host entry evaluates against the linked DSH packages and exports a function plugin.
try {
  const entry = await import(pathToFileURL(join(root, 'lib/host.js')).href)
  if (entry.name !== 'dsh-meeting-mode' || typeof entry.apply !== 'function' || entry.Config === undefined) fail('lib/host.js does not export name, apply and Config')
} catch (error) { fail(`lib/host.js cannot load: ${error.message}`) }

const checked = [...hostImports.values()].reduce((sum, names) => sum + names.size, 0) + [...clientMembers.values()].reduce((sum, names) => sum + names.size, 0)
if (failures.length > 0) {
  console.error(`Meeting mode is not compatible with DSH ${runtimeVersion}:\n- ${failures.join('\n- ')}`)
  process.exit(1)
}
console.log(`Meeting mode ${manifest.version} is compatible with DSH ${runtimeVersion} (${manifest.engines.dsh}); ${checked} DSH exports checked.`)
