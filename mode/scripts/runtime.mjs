import { createRequire } from 'node:module'
import { dirname, resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readFile, readdir, mkdir, symlink, lstat, realpath } from 'node:fs/promises'
export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
/** The DSH checkout this plugin runs inside: `DSH_HARNESS_ROOT`, else the sibling 0.2.2 worktree. */
export const harness = resolve(process.env.DSH_HARNESS_ROOT ?? resolve(root, '../../deepseek-harness-0.2.2'))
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
/** @returns every DSH and vendored package of the sibling checkout, by name, mapped to its package.json path. */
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
/** Link the checkout's DSH runtime peers so `link:` plugins resolve the same services; each must satisfy the declared range. */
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
  if(existing){if(await realpath(link)!==await realpath(target))throw new Error(`Runtime link already points elsewhere: ${name}`)}
  else await symlink(target,link,'dir')
 }
}
