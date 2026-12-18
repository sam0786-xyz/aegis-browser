import {launch,newProfile,root,exe,deepFind,until} from './browser.mjs'
import {readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {createServer} from 'node:http'
import assert from 'node:assert/strict'

const binary = process.env.AEGIS_PACKAGE
  ? join(root,'dist/Aegis-Browser-test/Aegis Browser.app/Contents/MacOS/Aegis Browser')
  : exe
const profile = newProfile()
const files = {'/index.html':'text/html','/smoke.js':'text/javascript','/smoke.css':'text/css','/baseline.txt':'text/plain'}
const server = createServer((req,res)=>{
  if (!Object.hasOwn(files,req.url)) return res.writeHead(404).end()
  res.setHeader('Content-Type',files[req.url]+'; charset=utf-8')
  if (req.url==='/baseline.txt') res.setHeader('Content-Disposition','attachment; filename="aegis-baseline.txt"')
  res.end(readFileSync(join(root,'lab/baseline',req.url)))
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const fixture = 'http://127.0.0.1:'+server.address().port+'/index.html'
const check = (value,label) => {assert.ok(value,label); console.log('PASS',label)}
let browser = launch(profile,[],binary)
try {
  const v = await browser.tab('brave://version/')
  const text = await v.evaluate('document.body.innerText')
  check(text.includes(binary) && text.includes(profile+'/Default'), 'version page binary and isolated profile')
  const local = await browser.tab(fixture)
  check(await local.evaluate(`document.querySelector('#count').click(); document.querySelector('output').value==='1'`),'local JavaScript')
  await local.evaluate("document.querySelector('a').click()")
  await until(()=>local.evaluate("document.title.endsWith('2')"),'history change')
  await local.evaluate('history.back()')
  await until(()=>local.evaluate("document.title.endsWith('1')"),'back navigation')
  await local.evaluate('history.forward()')
  await until(()=>local.evaluate("document.title.endsWith('2')"),'forward navigation')
  console.log('PASS history')
  for (const page of [v,local]) {
    await browser.send('Target.activateTarget',{targetId:page.targetId})
    await until(()=>page.evaluate('!document.hidden'),'visible tab')
  }
  console.log('PASS switching tabs')
  browser.observers.add(msg => {
    if (msg.method.startsWith('Browser.download')) console.log(msg.method,msg.params.state || 'started')
  })
  await browser.send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:join(profile,'sample'),eventsEnabled:true})
  await local.evaluate("document.querySelector('[download]').click()")
  const file = join(profile,'sample/aegis-baseline.txt')
  await until(()=>existsSync(file),'download')
  check(readFileSync(file).equals(readFileSync(join(root,'lab/baseline/baseline.txt'))),'download contents')
  const remote = await browser.tab('https://example.com/')
  check(await remote.evaluate("location.origin==='https://example.com' && document.title==='Example Domain' && isSecureContext"),'HTTPS')
  for (const [url,selector] of [
    ['brave://settings/','settings-ui'],
    ['brave://settings/shields','settings-default-brave-shields-page'],
    ['brave://extensions/','extensions-manager']]) {
    const page = await browser.tab(url)
    await until(()=>page.evaluate(`(${deepFind})('${selector}')?.getBoundingClientRect().height > 0`),url)
    console.log('PASS',url)
  }
  const b = await browser.tab('brave://bookmarks/')
  const id = await b.evaluate(`chrome.bookmarks.create({title:'Aegis baseline',url:'https://example.test/'}).then(b=>b.id)`)
  check(!!id,'test bookmark created')
  await browser.close()
  console.log('PASS clean shutdown')
  browser = launch(profile,[],binary)
  const restarted = await browser.tab('brave://bookmarks/')
  check(await restarted.evaluate(`chrome.bookmarks.get(${JSON.stringify(id)}).then(([b])=>b.title==='Aegis baseline' && b.url==='https://example.test/')`),'bookmark after restart')
} finally {
  server.close()
  await browser.close()
  console.log('PASS shutdown')
}
