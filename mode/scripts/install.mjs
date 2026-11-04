/** Install into a profile of the sibling DSH checkout's CLI, after checking that its version satisfies `engines.dsh`. */
import {spawnSync} from 'node:child_process'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {root,harness,require} from './runtime.mjs'
const args=process.argv.slice(2)
if(args.length>2 || (args.length && args[0]!=='--profile'))throw new Error('Usage: node scripts/install.mjs [--profile web|desktop]')
const profile=args[1] ?? 'web'
if(!['web','desktop'].includes(profile))throw new Error('Choose web for Tauri, or desktop for the official Electron profile')
function run(command,args){const result=spawnSync(command,args,{stdio:'inherit'});if(result.error)throw result.error;if(result.status!==0)process.exit(result.status ?? 1)}
const cli=join(harness,'apps/cli/lib/bin.js')
const version=spawnSync(process.execPath,[cli,'--version'],{encoding:'utf8'})
if(version.status!==0)throw new Error(`Build DSH first; ${cli} --version failed`)
const range=JSON.parse(await readFile(join(root,'package.json'),'utf8')).engines.dsh
const running=version.stdout.trim()
if(!require('semver').satisfies(running,range,{includePrerelease:true}))throw new Error(`DSH ${running} is outside this plugin's engines.dsh range ${range}`)
run(process.execPath,[join(root,'scripts/build.mjs')])
run(process.execPath,[cli,'plugin','--profile',profile,'add',`link:${root}`,'--offline','--config.auto-install-peers=false'])
console.log(`Meeting mode installed into ${profile}. Restart the application to load its Host and Client.`)
