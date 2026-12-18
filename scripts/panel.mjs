import assert from 'node:assert/strict'
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {launch,newProfile,root,deepFind,until} from './browser.mjs'

const selector = '('+deepFind+')'
const pick = id => selector+'("#aegis'+id+'")'
const pageName = 'brave://settings/shields'
const screen = async (page, name) => {
  if (!process.env.AEGIS_CAPTURE) return
  await page.command('Page.bringToFront')
  const {data} = await page.command('Page.captureScreenshot',{format:'png', fromSurface:process.env.AEGIS_CAPTURE !== 'view'})
  const screenshots = join(root,'docs','screenshots')
  mkdirSync(screenshots,{recursive:true})
  writeFileSync(join(screenshots,name+'.png'),Buffer.from(data,'base64'))
}
const review = 'Matched local review rule R1.'
const exception = 'Matched local exception E1.'
const miss = 'No local rule matched. This does not establish site safety.'
const invalid = 'Enter an HTTP or HTTPS URL with a supported hostname.'
const unavailable = 'Local rules could not be checked.'
for (const enabled of [false,true]) {
  const profile = newProfile()
  const netLog = join(profile,'network.json')
  const b = launch(profile, [
    '--disable-backgrounding-occluded-windows',
    '--log-net-log='+netLog,
    enabled ? '--enable-features=AegisSiteRules,AegisRustContainerNames'
            : '--disable-features=AegisSiteRules'
  ])
  try {
    const page = await b.tab(pageName)
    const js = page.evaluate
    const app = selector+'("settings-default-brave-shields-page")'
    await until(()=>js(app+'?.offsetHeight>0'),'Shields page')
    if (!enabled) {
      assert.equal(await js('!!'+pick('Panel')),false)
      console.log('PASS disabled panel absent, Shields visible')
      continue
    }
    await until(()=>js(pick('Panel')+'?.offsetHeight>0'),'Site Rules')
    await page.command('Network.enable')
    const requests = []
    b.observers.add(msg=>{
      if(msg.method==='Network.requestWillBeSent' && new URL(msg.params.request.url).hostname.endsWith('.test')) {
        requests.push(msg.params.type)
      }
    })
    const result = () => js(pick('Result')+'.textContent')
    const input = async url => {
      await js(pick('Url')+'.focus();'+pick('Url')+'.select()')
      await page.command('Input.insertText',{text:url})
    }
    const click = id => js(pick(id)+'.click()')
    const submit = async (url, message, host = '') => {
      await input(url)
      await click('Check')
      await until(async()=> (await result()).length>0,'rule result',5000)
      assert.equal(await result(),host+message)
    }
    const canonical = 'tracker.example.test'
    await submit('https://TRACKER.example.test:8443/a?x=1#part',review,canonical)
    await screen(page,'site-rules')
    await submit('https://docs.tracker.example.test/',exception,'docs.'+canonical)
    await submit('https://example.test/?next=tracker.example.test',miss,'example.test')
    await submit('https://bücher.example.test',miss,'xn--bcher-kva.example.test')
    for (const value of ['https://tracker.example.test@other.test/', 'file:///tmp/x',
        'data:text/plain,test','http://127.1/','https://','https://example.test/'+'é'.repeat(2100)]) {
      await submit(value,invalid)
    }
    console.log('PASS canonical host, review, exception, no match, IDN, invalid input and UTF-8 limit')
    await input('http://tracker.example.test')
    for (const type of ['keyDown','keyUp']) await page.command('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13})
    await until(async()=>await result()===canonical+review,'keyboard submission')
    assert.equal(await js(pick('Url')+'.labels.length'),1)
    assert.equal(await js(pick('Result')+'.getAttribute("role")'),'status')
    await page.command('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'}]})
    await page.command('Emulation.setDeviceMetricsOverride',{width:440,height:790,deviceScaleFactor:1,mobile:false})
    // Start a new settings document with the narrow media query already active.
    await page.command('Page.reload')
    await until(async()=> {
      try { return await js('document.readyState==="complete" && '+pick('Panel')+'?.getBoundingClientRect().right <= innerWidth') }
      catch { return false }
    },'responsive settings page')
    await submit('https://docs.tracker.example.test/',exception,'docs.'+canonical)
    await screen(page,'site-rules-dark')
    assert.equal(await js(pick('Panel')+'.scrollWidth <= '+pick('Panel')+'.clientWidth'),true)
    if (process.env.TRACE_TEST) {
      for (const id of ['Panel','Url','Check','Clear','Result']) {
        console.log(id,await js('((e)=>[innerWidth,e.offsetWidth,e.getBoundingClientRect().left,e.getBoundingClientRect().right,getComputedStyle(e).maxWidth])('+pick(id)+')'))
      }
    }
    for (const id of ['Url', 'Check', 'Clear', 'Result']) {
      assert.equal(await js(pick(id)+'.getBoundingClientRect().right <= innerWidth'),true)
    }
    console.log('PASS keyboard, accessible controls and narrow dark layout')
    await js(pick('Check')+'.click();'+pick('Clear')+'.click()')
    assert.equal(await result(),'')
    assert.equal(await js(pick('Url')+'.value'),'')
    // Simulate a late UI response, then reject a request in this disposable page.
    await js(`(() => {
      const proxy = ${app}.browserProxy_
      const real = proxy.checkSiteRules.bind(proxy)
      proxy.checkSiteRules = () => new Promise(resolve => {window.finishOld = resolve});
      ${pick('Url')}.value = 'https://example.test/';
      ${pick('Check')}.click()
      proxy.checkSiteRules = real
    })()`)
    await submit('https://tracker.example.test/',review,canonical)
    await js("window.finishOld({host:'example.test',status:'aegisNoMatch'})")
    assert.equal(await result(),canonical+review)
    await js(app+'.browserProxy_.checkSiteRules = async () => {throw Error("simulated")} ; void 0')
    await submit('https://example.test/',unavailable)
    await click('Clear')
    assert.equal(await result(),'')
    assert.deepEqual(requests,[])
    assert.equal(await js('location.pathname'),'/shields')
    await input('https://tracker.example.test/')
    await js(app+'.onAdblockPageClick_()')
    await until(()=>js('location.pathname !== "/shields"'),'Shields subpage')
    await js('history.back()')
    await until(()=>js('location.pathname === "/shields" && '+pick('Url')+'?.value === ""'),'clear on leaving Shields',5000)
    console.log('PASS clear on leaving Shields')
    console.log('PASS stale response, failure, clear, no navigation or test-host page requests')
  } finally {
    await b.close()
  }
  if (enabled) {
    const {events} = JSON.parse(readFileSync(netLog,'utf8'))
    assert.ok(events.length > 0)
    assert.ok(!events.some(e=>/example\.test|other\.test/i.test(JSON.stringify(e))))
    console.log('PASS no synthetic host in browser NetLog events',events.length)
  }
}
