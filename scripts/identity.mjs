import {setTimeout as delay} from 'node:timers/promises'
import {execFileSync} from 'node:child_process'
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {exe, launch, newProfile, out} from './browser.mjs'

const upstream = '/Applications/Brave Browser.app'
const brave = upstream+'/Contents/MacOS/Brave Browser'
const aegis = join(out,'Aegis Browser.app')
const info = bundle => JSON.parse(execFileSync('/usr/bin/plutil',
  ['-convert','json','-o','-',join(bundle,'Contents/Info.plist')]))
const id = 'local.aegis.Browser.development'
assert.equal(info(aegis).CFBundleIdentifier,id)
assert.equal(info(aegis).CFBundleExecutable,'Aegis Browser')
assert.equal(info(aegis).CrProductDirName,'Aegis/Aegis-Browser-Development')
assert.equal(info(upstream).CFBundleIdentifier,'com.brave.Browser')
for (const key of ['KSUpdateURL','SUFeedURL']) assert.ok(!info(aegis)[key])
for (const suffix of ['', ' (GPU)', ' (Renderer)']) {
  const helper = info(join(out,'Aegis Browser Helper'+suffix+'.app'))
  assert.ok(helper.CFBundleIdentifier.startsWith(id+'.'),helper.CFBundleIdentifier)
  assert.equal(helper.CFBundleExecutable,'Aegis Browser Helper'+suffix)
}
console.log('PASS development identifier, executable, helper identities and no app feed')
const a = newProfile(), b = newProfile()
assert.notEqual(a,b)
const check = async (process, binary, profile) => {
  const page = await process.tab('brave://version/')
  const report = await page.evaluate('document.body.innerText')
  assert.ok(report.includes(binary) && report.includes(profile+'/Default'))
  return process.tab('brave://bookmarks/')
}
const count = page => page.evaluate("chrome.bookmarks.search({url:'https://isolation.example.test/'}).then(rows=>rows.length)")
let dev = launch(a)
const stable = launch(b,[],brave)
try {
  const test = await check(dev,exe,a)
  const original = await check(stable,brave,b)
  console.log('PASS concurrent browser versions with separate test profiles')
  assert.equal(await count(test),0)
  assert.equal(await count(original),0)
  await test.evaluate("chrome.bookmarks.create({title:'Aegis only',url:'https://isolation.example.test/'})")
  assert.equal(await count(test),1)
  assert.equal(await count(original),0)
  console.log('PASS bookmark created only in Aegis')
  // Let first-run work settle before asking both browsers to shut down.
  await delay(5000)
  await dev.close()
  dev = launch(a)
  assert.equal(await count(await check(dev,exe,a)),1)
  assert.equal(await count(original),0)
  console.log('PASS isolated bookmark survives Aegis restart, absent from Brave')
} finally {
  await delay(3000)
  await Promise.all([dev.close(),stable.close()])
}
