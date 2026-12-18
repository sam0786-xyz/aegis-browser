import {spawn} from 'node:child_process'
import {closeSync, lstatSync, mkdtempSync, openSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {setTimeout as delay} from 'node:timers/promises'
import {once} from 'node:events'

export const root = fileURLToPath(new URL('../', import.meta.url))
export const out = join(root, 'src/out/Component_arm64')
const runtime = process.env.AEGIS_PREVIEW_DIR
  ? join(process.env.AEGIS_PREVIEW_DIR,'Runtime') : out
export const exe = join(runtime, 'Aegis Browser.app/Contents/MacOS/Aegis Browser')
// Track only disposable profiles created by this test process. Demo profiles
// and folders left by other processes must never be selected for removal.
const profiles = new Map()
export function newProfile() {
  const path = mkdtempSync(join(tmpdir(), 'aegis-automation-'))
  profiles.set(path, {stat:lstatSync(path), active:0})
  return path
}

process.on('exit', code => {
  if (code !== 0 || process.env.AEGIS_KEEP_TESTS) return
  for (const [path, {stat,active}] of profiles) {
    if (active) continue
    const current = lstatSync(path,{throwIfNoEntry:false})
    if (current?.isDirectory() && current.ino === stat.ino && current.dev === stat.dev) {
      rmSync(path,{recursive:true})
    }
  }
})
export async function until(check, label, timeout = 20000) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    const value = await check()
    if (value) return value
    await delay(150)
  }
  throw Error('Timed out waiting for ' + label)
}

// Only automate a new child process using private inherited pipes.
export function launch(profile, flags = [], binary = exe) {
  const disabled = ['DialMediaRouteProvider']
  flags = flags.filter(flag => {
    if (!flag.startsWith('--disable-features=')) return true
    disabled.push(flag.slice('--disable-features='.length))
    return false
  })
  const managed = profiles.get(profile)
  if (!managed) throw Error('Tests require a new isolated profile')
  const log = openSync(join(profile,'test.log'),'a',0o600)
  const child = spawn(binary, ['--user-data-dir='+profile, '--no-first-run',
    '--no-default-browser-check', '--enable-automation', '--disable-features='+disabled.join(','), '--use-mock-keychain', '--remote-debugging-pipe',
    ...flags, 'about:blank'], {stdio: ['ignore','ignore',
      log, 'pipe','pipe']})
  closeSync(log)
  managed.active++
  const exit = once(child, 'exit')
  const pending = new Map()
  let next = 0, buffer = ''
  const observers = new Set()
  child.stdio[4].setEncoding('utf8')
  child.stdio[4].on('data', data => {
    const parts = (buffer+data).split('\0')
    buffer = parts.pop()
    for (const part of parts) {
      const msg = JSON.parse(part)
      if (msg.id) pending.get(msg.id)?.(msg)
      else for (const observe of observers) observe(msg)
    }
  })
  child.once('exit', (code) => {
    if (code === 0) managed.active--
    for (const cb of pending.values()) cb({error:{message:'browser exited'}})
  })
  function send(method, params = {}, sessionId) {
    return new Promise((resolve,reject) => {
      if (child.exitCode !== null || child.signalCode) return reject(Error('Browser exited'))
      const id = ++next
      if (process.env.TRACE_TEST) console.log("send", id, method)
      // The first launch after extraction can spend several minutes loading libraries.
      const coldStart = id === 1 && process.env.AEGIS_PREVIEW_DIR
      const timeout = coldStart ? 360000 : method === 'Page.captureScreenshot' ? 8000 : 180000
      const timer = setTimeout(() => {pending.delete(id); reject(Error(method+' timeout'))}, timeout)
      pending.set(id, msg => {
        pending.delete(id)
        clearTimeout(timer)
        if (process.env.TRACE_TEST) console.log("reply",id,method)
        if (msg.error) reject(Error(method+' '+msg.error.message))
        else resolve(msg.result)
      })
      child.stdio[3].write(JSON.stringify({id,method,params,sessionId})+'\0')
    })
  }
  async function tab(url) {
    const {targetId} = await send('Target.createTarget',{url})
    const {sessionId} = await send('Target.attachToTarget',{targetId,flatten:true})
    const command = (method,params) => send(method,params,sessionId)
    async function evaluate(expression) {
      const resp = await command('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true})
      if (resp.exceptionDetails) throw Error(resp.exceptionDetails.exception?.description || 'evaluation failed')
      return resp.result.value
    }
    await until(async()=> {
      try {return await evaluate("document.readyState === 'complete' && location.href !== 'about:blank'")}
      catch {return false}
    }, 'page load')
    return {targetId,command,evaluate}
  }
  async function close() {
    if (child.exitCode === null && !child.signalCode) await send('Browser.close')
    const [code,signal] = await exit
    if (code !== 0) throw Error('Unexpected shutdown '+(signal||code))
  }
  return {send,tab,close,observers}
}

export const deepFind = `function find(selector, root = document) {
  const match = root.querySelector(selector)
  if (match) return match
  for (const el of root.querySelectorAll('*')) {
    if (el.shadowRoot) {
      const child = find(selector, el.shadowRoot)
      if (child) return child
    }
  }
}`
