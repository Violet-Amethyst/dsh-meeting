import { resolve, join } from 'node:path'
import { readFile, writeFile, mkdir, cp } from 'node:fs/promises'
import {root,harness,loadBuildTools,linkRuntimePeers} from './runtime.mjs'
await linkRuntimePeers()
const {build,transform}=await loadBuildTools()
const packages = new Map()
for (const folder of ['asr/asr','asr/voiceprint','asr/asr-xai','asr/asr-assemblyai','meeting-controller']) {
 const dir = resolve(root, '../packages', folder)
 const manifest = JSON.parse(await readFile(join(dir, 'package.json'), 'utf8'))
 packages.set(manifest.name, dir)
}
const local = { name: 'meeting-local', setup(builder) {
 builder.onResolve({ filter: /^@deepseek-ai\/dsh-/ }, args => {
  for (const [name, dir] of packages) {
   if (args.path === name) return { path: join(dir, 'src/index.ts') }
   if (args.path === `${name}/remote`) return { path: join(root, 'src/remote-face.ts') }
  }
  if (builder.initialOptions.platform === 'node') return {path:args.path,external:true}
 })
 builder.onResolve({ filter: /^@deepseek-ai\/dsh-api-gateway\/client$/ }, args => args.kind === 'import-statement' ? { path: args.path, external: true } : undefined)
}}
await mkdir(join(root, 'lib'), { recursive: true })
await cp(join(root, 'assets/pwa'), join(root, 'lib/pwa'), { recursive: true })
for (const face of ['host','remote','typert']) {
 const entry = face === 'host' ? join(root, 'src/host.ts') : join(root, `src/${face}-face.ts`)
 await build({ entryPoints: [entry], outfile: join(root, `lib/${face}.js`), bundle: true, format: 'esm', platform: 'node', target: 'node24', nodePaths: [join(harness, 'apps/cli/node_modules'),join(harness, 'packages/api/gateway/node_modules'),join(harness, 'node_modules')], banner: {js: "import {createRequire as nodeCreateRequire} from 'node:module';const require=nodeCreateRequire(import.meta.url);"}, plugins: [local], external: ['@deepseek-ai/cordis','@deepseek-ai/schemastery'], tsconfigRaw: { compilerOptions: { experimentalDecorators: false } } })
}
const cssPlugin = { name: 'meeting-css', setup(builder) {
 builder.onLoad({ filter: /\.module\.css$/ }, async args => {
  const result = transform({ filename: args.path, code: Buffer.from(await readFile(args.path)), cssModules: true })
  const classes = Object.fromEntries(Object.entries(result.exports).sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0).map(([key, value]) => [key,value.name]))
  const code = result.code.toString()
  return { loader: 'js', contents: `const css=${JSON.stringify(code)};if(typeof document!=='undefined'){const tag=document.createElement('style');tag.dataset.plugin='dsh-meeting-mode';tag.textContent=css;document.head.appendChild(tag)};export default ${JSON.stringify(classes)};` }
 })
}}
await build({ entryPoints: [join(root, 'src/client.tsx')], outfile: join(root, 'lib/client.js'), bundle: true, format: 'cjs', platform: 'browser', target: 'es2022', jsx: 'automatic', tsconfigRaw:{compilerOptions:{}}, nodePaths: [join(harness, 'apps/cli/node_modules'),join(harness, 'packages/api/gateway/node_modules'),join(harness, 'node_modules')], plugins: [local,cssPlugin], external: ['react','react/jsx-runtime','@deepseek-ai/cordis','@deepseek-ai/dsh-client-store','@deepseek-ai/dsh-client-ui-primitives','@deepseek-ai/dsh-client-ui-slots','@deepseek-ai/dsh-api-gateway/client'], banner: { js: `window.__ModuleLoader__.load({id:'dsh-meeting-mode',factory:(require)=>{const module={exports:{}};const exports=module.exports;` }, footer: { js: 'return module.exports;}});' } })
