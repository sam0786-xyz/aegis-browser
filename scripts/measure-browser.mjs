import {launch,newProfile,root,deepFind,until} from './browser.mjs'
import {execFileSync} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import {pathToFileURL} from 'node:url'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'

const fixture = pathToFileURL(join(root,'lab/baseline/index.html')).href
const baseline = process.env.AEGIS_BASELINE === '1'
const states = ['fresh','restart']
const now = () => performance.now()
async function run(profile,state) {
  const start = now()
  const browser = launch(profile,baseline ? [] : ['--enable-features=AegisSiteRules,AegisRustContainerNames'])
  let peak = 0
  const sample = async () => {
    const {processInfo} = await browser.send('SystemInfo.getProcessInfo')
    const pids = processInfo.map(p=>p.id).filter(pid=>pid>0)
    const output = execFileSync('/bin/ps',['-o','rss=','-p',pids.join(',')],{encoding:'utf8'})
    const rss = output.trim().split(/\s+/).reduce((total,s)=>total+Number(s),0)
    peak = Math.max(peak,rss/1024)
    return new Map(processInfo.map(p=>[p.id,p.cpuTime]))
  }
  try {
    const ready = async () => {
      const page = await browser.tab(fixture)
      assert.equal(await page.evaluate("document.querySelector('#count').click(); document.querySelector('output').value"),'1')
    }
    await ready()
    const startupMs = now()-start
    await sample()
    const tabStart = now()
    const blank = await browser.send('Target.createTarget',{url:'about:blank'})
    const tabMs = now()-tabStart
    await browser.send('Target.closeTarget',{targetId:blank.targetId})
    const second = now()
    await ready()
    const interactiveMs = now()-second
    await sample()
    await delay(2000)
    const before = await sample()
    const interval = now()
    await delay(2000)
    const after = await sample()
    const seconds = (now()-interval)/1000
    let cpu = 0
    for (const [pid,t] of after) if (before.has(pid)) cpu += t-before.get(pid)
    const idlePct = cpu/seconds*100
    let panelMs
    if (!baseline) {
      const page = await browser.tab('brave://settings/shields')
      const find = '('+deepFind+')'
      await until(()=>page.evaluate(find+'("#aegisUrl")?.offsetWidth>0'),'Site Rules')
      panelMs = await page.evaluate(`(async()=>{
        const find=${deepFind}
        const view=find('settings-default-brave-shields-page')
        const field=find('#aegisUrl')
        const output=find('#aegisResult')
        field.value='https://tracker.example.test/'
        const start=performance.now()
        for(let i=0;i<100;i++) {
          await view.checkRules_()
          if (!output.textContent.includes('R1')) throw Error('Unexpected rule')
        }
        return (performance.now()-start)/100
      })()`)
    }
    return {state,startupMs,tabMs,interactiveMs,idlePct,peakSampleMiB:peak,panelMs}
  } finally {
    await browser.close()
  }
}
for (let i=0;i<5;i++) {
  const profile = newProfile()
  for (const state of states) console.log(JSON.stringify(await run(profile,state)))
}
