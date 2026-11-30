import { createRequire } from 'node:module'
import { dirname, resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import { readFile, readdir, mkdir, symlink, lstat, realpath, unlink } from 'node:fs/promises'
export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
/** Development-only: the built DSH checkout that build, test and smoke compile against. Installed plugins never read it. */
function harnessRoot() {
 const fromEnv=process.env.DSH_HARNESS_ROOT
 if(fromEnv)return resolve(fromEnv)
 const file=join(root,'.dsh-harness-root')
 try{const value=readFileSync(file,'utf8').trim();if(value)return resolve(root,value)}catch(error){if(error.code!=='ENOENT')throw error}
 throw new Error(`Set DSH_HARNESS_ROOT to a built DSH checkout, or write its path into ${file} (git-ignored).`)
}
export const harness = harnessRoot()
export const require = createRequire(join(harness, 'package.json'))
/** The installed DSH esbuild package: the `.bin` shim when present, else the newest copy in the pnpm store. */
async function installedEsbuildDir() {
 const shim=await readFile(join(harness,'node_modules/.bin/esbuild'),'utf8').catch(error=>{if(error.code==='ENOENT')return null;throw error})
 const target=shim?.match(/^# cmd-shim-target=(.+)$/m)?.[1]
 if(target)return dirname(dirname(target))
 const store=join(harness,'node_modules/.pnpm')
 const copies=(await readdir(store)).filter(name=>/^esbuild@\d/.test(name))
 const newest=copies.sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).at(-1)
 if(!newest)throw new Error('Cannot find an installed esbuild in the DSH checkout; install its locked dependencies first.')
 return join(store,newest,'node_modules/esbuild')
}
export async function loadBuildTools() {
 let esbuild
 try { esbuild=require('esbuild') } catch(error) {
  if(error.code!=='MODULE_NOT_FOUND')throw error
  esbuild=require(await installedEsbuildDir())
 }
 return {build:esbuild.build,transform:require('lightningcss').transform}
}
/** @returns every DSH and vendored package of the development checkout, by name, mapped to its package.json path. */
export async function workspacePackages(){
 const workspace=new Map()
 async function scan(dir){
  const pkg=await readFile(join(dir,'package.json'),'utf8').catch(error=>{if(error.code==='ENOENT')return null;throw error})
  if(pkg){const value=JSON.parse(pkg);workspace.set(value.name,join(dir,'package.json'));return}
  for(const entry of await readdir(dir,{withFileTypes:true}))if(entry.isDirectory()&&!entry.name.startsWith('.')&&!['node_modules','lib','dist','tests','src'].includes(entry.name))await scan(join(dir,entry.name))
 }
 await scan(join(harness,'packages'))
 await scan(join(harness,'vendor'))
 return workspace
}
/** Link the checkout's DSH runtime peers for build, test, smoke and `link:` installs; each must satisfy the declared range. */
export async function linkRuntimePeers(){
 const manifest=JSON.parse(await readFile(join(root,'package.json'),'utf8'))
 const workspace=await workspacePackages()
 for(const [name,version] of Object.entries(manifest.peerDependencies)){
  const peerManifest=workspace.get(name) ?? require.resolve(`${name}/package.json`,{paths:[join(harness,'apps/cli'),harness]})
  const actual=JSON.parse(await readFile(peerManifest,'utf8'))
  if(!require('semver').satisfies(actual.version,version,{includePrerelease:true}))throw new Error(`${name}: meeting requires ${version}, found ${actual.version}`)
  const target=dirname(peerManifest)
  const link=join(root,'node_modules',name)
  await mkdir(dirname(link),{recursive:true})
  const existing=await lstat(link).catch(error=>{if(error.code==='ENOENT')return null;throw error})
  if(existing&&!existing.isSymbolicLink())throw new Error(`${link} is not a runtime link; remove it before building`)
  // A link left by an earlier checkout is re-pointed: the current checkout is the only one these scripts build against.
  if(existing&&await realpath(link).catch(error=>{if(error.code==='ENOENT')return null;throw error})===await realpath(target))continue
  if(existing)await unlink(link)
  await symlink(target,link,'dir')
 }
 // Linked development builds can reuse the workstation's installed native runtime.
 const senseVoice=workspace.get('@deepseek-ai/dsh-experimental-speech-to-text-sensevoice')
 const nativeLink=join(root,'node_modules','sherpa-onnx-node')
 if(senseVoice && !await lstat(nativeLink).catch(error=>{if(error.code==='ENOENT')return null;throw error})){
  let nativeManifest
  try { nativeManifest=createRequire(senseVoice).resolve('sherpa-onnx-node/package.json') }
  catch(error){if(error.code==='MODULE_NOT_FOUND')return;throw error}
  await symlink(dirname(nativeManifest),nativeLink,'dir').catch(error=>{if(error.code!=='EEXIST')throw error})
 }
}
