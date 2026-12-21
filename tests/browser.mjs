import {realpathSync,mkdirSync,existsSync,mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {resolve} from 'node:path'
import {once} from 'node:events'
import {randomBytes} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {start} from '../server.mjs'
import {built,loopback} from '../lokal.mjs'
import jsQR from 'jsqr'
import {PNG} from 'pngjs'
import axe from 'axe-core'

mkdirSync('.local',{recursive:true})
if(!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync('.local/browsers')) process.env.PLAYWRIGHT_BROWSERS_PATH=resolve('.local/browsers')
const {chromium,webkit}=await import('playwright')
const dir=mkdtempSync(resolve('.local/profiles-'))
const clients=[],failures=[],servers=[]
const staticFile=pathToFileURL(resolve('index.html')).href
const baseServer=async opts=>{
  const srv=start({port:0,...opts})
  servers.push(srv)
  await once(srv,'listening')
  return 'http://127.0.0.1:'+srv.address().port
}
const base=await baseServer()
const turnPath=process.env.TURN_TEST || (existsSync(built)?built:null)
const turn=turnPath?await loopback(resolve(turnPath)):null
if(turn) console.log('Lokaler coturn, nur Relay über Loopback')
async function configure(p) {
  if(!turn) return
  if(await p.evaluate(()=>document.documentElement.dataset.local==="on")) return
  assert.equal(turn.child.exitCode,null)
  await click(p,'network')
  await fill(p,'turn',turn.config.urls)
  await fill(p,'user',turn.config.username)
  await fill(p,'password',turn.config.credential)
  await click(p,'relay')
  await p.locator('#settings .primary').click()
}
const click=(p,id)=>p.locator('#'+id).click()
const fill=(p,id,text)=>p.locator('#'+id).fill(text)
const val=(p,id)=>p.locator('#'+id).inputValue()
const text=(p,id)=>p.locator('#'+id).textContent()
const shows=(p,id)=>p.locator('#'+id).waitFor({state:'visible'})
const has=(p,id,part)=>p.waitForFunction(([id,part])=>document.getElementById(id).textContent.includes(part),[id,part])
const same=(p,id,value)=>p.waitForFunction(([id,v])=>document.getElementById(id).value===v,[id,value])
const visible=(p,id)=>p.locator('#'+id).isVisible()
const checkWidth=async p=>assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true)
const ok=name=>console.log('OK',name)
const mobile={width:375,height:812},wide={width:1350,height:940}
async function profile(engine,name,synthetic=true) {
  const c=await engine.launchPersistentContext(dir+'/'+name,{executablePath:engine===chromium?(process.env.CHROMIUM_PATH||(existsSync('.local/chromium')?realpathSync('.local/chromium'):undefined)):undefined,headless:true,ignoreHTTPSErrors:true,acceptDownloads:true,viewport:wide,locale:'de-DE'})
  clients.push(c)
  const p=c.pages()[0]||await c.newPage()
  await p.addInitScript(()=>{
    window.RTCPeerConnection=class extends window.RTCPeerConnection {
      constructor(...args){super(...args);window.testPeer=this}
    }
  })
  p.setDefaultTimeout(22000)
  p.on('pageerror',err=>failures.push([name,err.name,err.message.slice(0,95)]))
  p.on('request',req=>{
    const url=new URL(req.url())
    if(!['file:','data:','blob:'].includes(url.protocol) && (url.hostname!=='127.0.0.1'||url.search||!['/','/signal','/index.html'].includes(url.pathname))) failures.push([name,'fremder Request'])
  })
  if(synthetic) await p.addInitScript(()=>{
    if(location.protocol==='about:') return
    window.testMedia={calls:[],tracks:[],mode:'accept'}
    const t=window.testMedia
    const make=async kind=>{
      t.calls.push(kind)
      if(t.mode==='deny') throw new DOMException('Test','NotAllowedError')
      if(t.mode==='delay') await new Promise(resolve=>{t.next=resolve})
      let stream
      if(kind==='video') {
        const c=document.createElement('canvas'),g=c.getContext('2d')
        t.c=c
        c.width=640;c.height=360
        let n=0
        const update=()=>{
          g.fillStyle=n%2?'#3250d3':'#0e847f';g.fillRect(0,0,c.width,c.height)
          g.fillStyle='#fff';g.font='36px sans-serif';g.fillText('Testbild '+(++n),40,70)
          g.fillRect(60+n*23%420,160,50,50)
        }
        update()
        const repeat=setInterval(update,155)
        stream=c.captureStream(12)
        const track=stream.getVideoTracks()[0]
        const stop=track.stop.bind(track)
        track.stop=()=>{stop();clearInterval(repeat)}
      } else {
        const a=new AudioContext(),osc=a.createOscillator(),gain=a.createGain(),target=a.createMediaStreamDestination()
        gain.gain.value=.0001
        osc.connect(gain);gain.connect(target);osc.start()
        stream=target.stream
      }
      t.tracks.push(...stream.getTracks())
      return stream
    }
    Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{value:()=>make('video')})
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:()=>make('audio')})
    t.end=kind=>{
      const track=t.tracks.find(track=>track.kind===kind && track.readyState==='live')
      track.stop()
      track.dispatchEvent(new Event('ended'))
    }
  })
  await p.goto(base)
  console.log(name,await p.evaluate(()=>navigator.userAgent.match(/(HeadlessChrome|Version)\/[\d.]+/)?.[0]))
  return p
}
async function diagnosis(p,name) {
  await p.goto(staticFile)
  await shows(p,'home')
  await click(p,'diagnose')
  await shows(p,'checks')
  await p.keyboard.press('Escape')
  if(await p.evaluate(()=>!!window.testMedia)) assert.equal(await p.evaluate(()=>testMedia.calls.length),0)
  await click(p,'guide');await click(p,'close')
  await click(p,'gateway');await shows(p,'gatewayInfo')
  assert.equal(await visible(p,'openGateway'),false)
  await click(p,'close')
  await click(p,'network');await fill(p,'stun','https://invalid.example')
  await p.locator('#settings .primary').click()
  await has(p,'settingsError','Prüfe')
  await click(p,'resetNetwork');await click(p,'close')
  await click(p,'method')
  assert(await p.locator('#automatic').isDisabled())
  await click(p,'manualMode')
  await checkWidth(p)
  await click(p,'theme')
  for(const width of [320,375,430,768]) {
    await p.setViewportSize({width,height:812})
    await checkWidth(p)
    if(width===375) await p.screenshot({path:'.local/'+name+'-mobile.png',fullPage:true})
  }
  await p.setViewportSize(wide)
  await click(p,'theme')
  await p.goto(base)
  await p.screenshot({path:'.local/'+name+'-home.png'})
  ok(name+' Einzeldatei, Diagnose, Tastatur, Netzwerkformular, Gateway-Hinweis, Hell/Dunkel und Breiten')
}
async function axeCheck(p) {
  await p.evaluate(axe.source)
  const violations=await p.evaluate(async()=> (await axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa']})).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]))
  console.log('axe',JSON.stringify(violations))
  assert.equal(violations.length,0)
}
async function request(a,b,link=false) {
  await configure(a)
  await click(a,'create')
  await shows(a,'pin')
  const pin=await text(a,'pin'),url=await val(a,'url')
  if(link) {
    const png=PNG.sync.read(Buffer.from((await a.locator('#qr').evaluate(c=>c.toDataURL())).split(',')[1],'base64'))
    assert(jsQR(new Uint8ClampedArray(png.data),png.width,png.height)?.data===url)
    assert(!url.includes(pin.replace(' ','')))
    if(await a.evaluate(()=>document.documentElement.dataset.local==='on')) await b.goto('about:blank')
    await b.goto(url)
    await b.waitForFunction(()=>!location.hash)
    await has(b,'joinText','Einladung')
  }
  await configure(b)
  await click(b,'join')
  if(!link) await fill(b,'code',pin)
  await click(b,'ring'); await shows(a,'allow')
  return pin
}
async function verify(a,b,accept=true) {
  await Promise.all([shows(a,'verify'),shows(b,'verify')])
  assert((await text(a,'sas'))===(await text(b,'sas')))
  assert(await a.locator('#accept').isDisabled())
  if(!accept) {
    await b.locator('#verify [data-stop]').click()
    await closed(a,b)
    return
  }
  await click(a,'match');await click(a,'accept')
  assert(!await visible(a,'room'))
  await click(b,'match');await click(b,'accept')
  await Promise.all([shows(a,'room'),shows(b,'room')])
  if(turn) {
    for(const p of [a,b]) assert(await p.evaluate(async()=>{
      let relay=false
      ;(await testPeer.getStats()).forEach(s=>{if(s.type==='local-candidate' && s.candidateType==='relay') relay=true})
      return relay
    }))
  }
  assert(!await visible(b,'share'))
  assert(!await visible(b,'docArea'))
  assert(await a.evaluate(()=>!testMedia.tracks.some(t=>t.readyState==='live')))
  await checkWidth(a);await checkWidth(b)
}
async function pair(a,b,link=false) {
  await request(a,b,link)
  await click(a,'allow');await verify(a,b)
}
async function closed(...pages) {
  for(const p of pages) {
    await shows(p,'home')
    assert(await p.evaluate(()=>!window.testPeer || testPeer.connectionState==='closed'))
    assert(await p.evaluate(()=>[...(window.testMedia?.tracks||[])].every(t=>t.readyState==='ended') && !document.querySelector('video').srcObject && !document.querySelector('audio').srcObject))
    for(const id of ['doc','message','out','incoming','password','url']) assert.equal(await val(p,id),'')
    for(const id of ['history','pin','sas','filename']) assert.equal(await text(p,id),'')
    assert.equal(await p.locator('#save').getAttribute('href'),null)
  }
}
async function manualPair(a,b) {
  await Promise.all([a.goto(staticFile),b.goto(staticFile)])
  await configure(a)
  await click(a,'create');await shows(a,'out')
  await configure(b)
  await click(b,'join')
  await fill(b,'incoming','{}');await click(b,'apply');await has(b,'feedback','Ungültiger')
  const offer=await val(a,'out')
  await fill(b,'incoming',offer);await click(b,'apply');await shows(b,'out')
  const answer=await val(b,'out')
  const old=JSON.parse(answer)
  old.id='1'.repeat(32)
  await fill(a,'incoming',JSON.stringify(old));await click(a,'apply');await has(a,'feedback','Falsche')
  await fill(a,'incoming',answer);await click(a,'apply')
  await verify(a,b)
  await chat(b,a)
  ok('Manueller Austausch file:// mit falscher Antwort, echter Verbindung und Chat')
}
async function chat(a,b) {
  const message='Hallo <em>am Fenster</em> '+Math.random().toString(36).slice(-5)
  await fill(a,'message',message);await a.press('#message','Enter')
  await has(b,'history',message)
  assert.equal(await b.locator('#history em').count(),0)
}
async function documentTest(a,b) {
  const value=Array.from({length:50},(_,i)=>'Zeile '+i).join('\n')
  await fill(a,'doc',value)
  assert.equal(await val(b,'doc'),'')
  await click(a,'grant');await same(b,'doc',value)
  assert(await a.locator('#doc').evaluate(d=>d.readOnly))
  await fill(b,'doc','Überarbeitet '+value);await same(a,'doc','Überarbeitet '+value)
  await b.locator('#doc').evaluate(d=>{d.focus();d.setSelectionRange(1,6)})
  await has(a,'selection','2–6')
  await click(b,'down');await a.waitForFunction(()=>document.querySelector('#doc').scrollTop>80)
  await click(b,'up');await a.waitForFunction(()=>document.querySelector('#doc').scrollTop===0)
  await click(a,'revoke');await same(b,'doc','')
  assert(!await visible(b,'docArea'))
  await fill(a,'doc','Neu');await click(a,'grant');await same(b,'doc','Neu')
  await click(b,'giveBack');await shows(a,'grant')
  assert.equal(await val(a,'doc'),'Neu')
  ok('Exklusive Notiz, Bearbeiten, Auswahl, Navigation, Widerruf, neue Freigabe und Rückgabe')
}
async function files(a,b) {
  const data=randomBytes(1048697)
  const offer=async()=>{
    const picker=a.waitForEvent('filechooser')
    await click(a,'pick')
    await (await picker).setFiles({name:'Probe.bin',mimeType:'application/octet-stream',buffer:data})
    await has(a,'picked','Probe.bin')
    assert(!await visible(b,'take'))
    await click(a,'offerFile');await shows(b,'take')
    assert(!await visible(b,'save'))
  }
  await offer();await click(b,'reject');await has(a,'sendStatus','Abgelehnt')
  await offer();await click(b,'take')
  await shows(b,'save')
  const pending=b.waitForEvent('download')
  await click(b,'save')
  const d=await pending
  assert.equal(d.suggestedFilename(),'Probe.bin')
  assert(readFileSync(await d.path()).equals(data))
  await has(a,'sendStatus','geprüft')
  await click(b,'discard')
  ok('Ablehnung, Annahme, Download und Bytevergleich '+data.length+' Byte')
}
async function image(a,b) {
  await click(a,'share');await shows(b,'picture');await shows(a,'picture')
  await b.waitForFunction(()=>document.querySelector('video').readyState>=2)
  const color=p=>p.locator('video').evaluate(v=>{
    const c=document.createElement('canvas'),g=c.getContext('2d')
    g.drawImage(v,0,0)
    return g.getImageData(5,5,1,1).data[2]
  })
  const before=await color(b)
  await b.waitForFunction(first=>{
    const c=document.createElement('canvas'),g=c.getContext('2d')
    g.drawImage(document.querySelector('video'),0,0)
    return Math.abs(first-g.getImageData(5,5,1,1).data[2])>30
  },before)
  assert.equal(await visible(a,'draw'),false)
  await click(b,'draw')
  const box=await b.locator('#marks').boundingBox()
  await b.mouse.move(box.x+box.width*.3,box.y+box.height*.4)
  await b.mouse.down()
  await b.mouse.move(box.x+box.width*.6,box.y+box.height*.4,{steps:10})
  await b.mouse.up()
  const marked=p=>p.waitForFunction(()=>{
    const c=document.querySelector('#marks'),g=c.getContext('2d')
    return g.getImageData(Math.round(c.width*.45),Math.round(c.height*.4),1,1).data[3]>0
  })
  await marked(a);await marked(b)
  await b.evaluate(()=>scrollTo(0,0))
  await b.screenshot({path:'.local/room.png',mask:[b.locator('#connection')]})
  await b.locator('#viewport').focus();await b.keyboard.press('ArrowDown')
  await a.waitForFunction(()=>{
    const c=document.querySelector('#marks')
    return c.getContext('2d').getImageData(c.width*.6+3,c.height*.42+5,1,1).data[3]>0
  })
  await click(b,'plus');await has(b,'zoom','125');await marked(b)
  await click(b,'pan');await click(b,'point')
  await click(b,'zoom');await click(b,'full');await shows(b,'fullStop')
  await click(b,'full')
  await b.locator('#fullStop').waitFor({state:'hidden'})
  await b.setViewportSize(mobile);await checkWidth(b);await marked(b)
  await a.evaluate(()=>{testMedia.c.width=540;testMedia.c.height=420})
  await b.waitForFunction(()=>{const v=document.querySelector('video');return Math.abs(v.videoWidth/v.videoHeight-540/420)<.04})
  await marked(a);await marked(b)
  await click(a,'clear')
  await b.waitForFunction(()=>{
    const c=document.querySelector('#marks')
    return c.getContext('2d').getImageData(c.width*.45,c.height*.4,1,1).data[3]===0
  })
  await b.setViewportSize(wide)
  ok('Bewegtes Livebild, Markierungen, Zeiger per Tastatur, Größenwechsel, Vollbild, Zoom und Löschen')
}
async function voice(a,b) {
  await click(a,'voice');await click(b,'decline')
  await has(a,'feedback','Sprachanfrage')
  assert.equal(await b.evaluate(()=>testMedia.calls.includes('audio')),false)
  await a.evaluate(()=>testMedia.mode='deny')
  await click(b,'voice');await click(a,'talk')
  await has(a,'feedback','Mikrofon nicht freigegeben')
  await shows(b,'voice')
  assert(await a.evaluate(()=>!testMedia.tracks.some(t=>t.kind==='audio')))
  await a.evaluate(()=>testMedia.mode='accept')
  await b.evaluate(()=>testMedia.mode='deny')
  await click(b,'voice');await click(a,'talk');await has(b,'voice','freigeben');await click(b,'voice')
  await has(b,'feedback','Mikrofon nicht freigegeben')
  await has(a,'voice','anfragen')
  assert(await a.evaluate(()=>!testMedia.tracks.some(t=>t.kind==='audio'&&t.readyState==='live')))
  await b.evaluate(()=>testMedia.mode='accept')
  ok('Mikrofonverweigerung auf beiden Seiten, bereits erteilte Teilfreigabe verworfen')
  await click(b,'voice');await click(a,'talk')
  await has(b,'voice','freigeben')
  assert(await b.evaluate(()=>!testMedia.tracks.some(t=>t.kind==='audio'&&t.readyState==='live')))
  await click(b,'voice')
  for(const p of [a,b]) {
    await has(p,'voice','aktiv')
    await p.waitForFunction(()=>document.querySelector('audio').srcObject?.getAudioTracks()[0]?.muted===false)
  }
  ok('Sprache abgelehnt, danach beidseitige Zustimmung, synthetische Tonspuren')
}
async function tls(a,b) {
  const cert=dir+'/cert.pem',key=dir+'/key.pem'
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=127.0.0.1','-keyout',key,'-out',cert],{stdio:'ignore'})
  const spare=start({port:0})
  await once(spare,'listening')
  const port=spare.address().port
  await new Promise(done=>spare.close(done))
  const origin='https://127.0.0.1:'+port
  await baseServer({origin,port,tls:{key:readFileSync(key),cert:readFileSync(cert)},gateway:'https://desktop.example/guacamole/'})
  await Promise.all([a.goto(origin),b.goto(origin)])
  await click(a,'gateway')
  assert.equal(await a.locator('#openGateway').getAttribute('href'),'https://desktop.example/guacamole/')
  await click(a,'close')
  await pair(a,b)
  await click(b,'stop');await closed(a,b)
  ok('HTTPS lokal mit Testzertifikat, Gateway-Link geprüft ohne Aufruf')
}
async function run() {
  const a=await profile(chromium,'chromium-a'),b=await profile(chromium,'chromium-b')
  const w=await profile(webkit,'webkit-c',false)
  await diagnosis(a,'chromium')
  await diagnosis(w,'webkit')
  await axeCheck(a)
  if(process.env.CROSS_ONLY!=='1') {
    await click(b,'join');await fill(b,'code','0');await click(b,'ring');await has(b,'feedback','zehn')
    await click(b,'stop')
    const pin=await request(a,b,true)
    await click(w,'join');await fill(w,'code',pin);await click(w,'ring')
    await shows(w,'home');await has(w,'feedback','abgelaufen')
    await a.locator('#knock [data-stop]').click()
    await closed(a,b)
    await click(b,'join');await fill(b,'code',pin);await click(b,'ring');await has(b,'feedback','abgelaufen')
    ok('Link, QR dekodiert, dritter Browser, Ablehnung, falscher und verbrauchter Code')
    await request(a,b);await click(a,'allow');await verify(a,b,false)
    ok('Abbruch beim Prüfzeichenabgleich')
    await pair(a,b,true)
    await axeCheck(a)
    await a.setViewportSize({width:320,height:680});await checkWidth(a);await a.setViewportSize(wide)
    await chat(a,b);await chat(b,a)
    await documentTest(a,b)
    await files(a,b)
    await a.evaluate(()=>testMedia.mode='deny')
    await click(a,'share');await has(a,'feedback','nicht freigegeben')
    assert(!await visible(b,'picture'))
    await a.evaluate(()=>testMedia.mode='accept')
    await image(a,b)
    await voice(a,b)
    await click(a,'grant')
    await a.evaluate(()=>testMedia.end('video'))
    await closed(a,b)
    ok('Simulierte Ablehnung und browserseitiger Stopp einschließlich aktiver Sprache und Notiz')
    await pair(a,b)
    await a.evaluate(()=>testMedia.mode='delay')
    await click(a,'share')
    await click(b,'stop');await closed(a,b)
    await a.evaluate(()=>testMedia.next())
    await a.waitForFunction(()=>testMedia.tracks.at(-1).readyState==='ended')
    ok('Späte Medienzusage nach Abbruch verworfen')
    await manualPair(a,b)
    await click(a,'share');await shows(b,'picture')
    await click(b,'voice');await click(a,'talk');await has(b,'voice','freigeben');await click(b,'voice')
    await has(a,'voice','aktiv')
    await b.evaluate(()=>testMedia.end('audio'))
    await closed(a,b)
    ok('Erneute Freigabe und simulierter Mikrofonentzug')
    await tls(a,b)
    if(turn) {
      const here=await baseServer({localRelay:turn.config})
      await Promise.all([a.goto(here),b.goto(here)])
      await has(a,'modeInfo','diesem Rechner')
      assert(!await visible(a,'network'))
      await pair(a,b,true)
      await chat(a,b)
      await click(a,'share');await shows(b,'picture')
      await b.reload()
      await closed(a,b)
      ok('Lokaler Komfortstart mit automatischem Relay, Livebild und Abbruch durch Neuladen')
    }
  }
  if(process.env.SKIP_CROSS!=='1') {
    await a.goto(base);await w.goto(base)
    console.log('Starte Chromium → WebKit')
    await pair(a,w)
    await chat(a,w);await chat(w,a)
    await documentTest(a,w)
    await files(a,w)
    await image(a,w)
    await click(w,'stop');await closed(a,w)
    ok('Chromium → WebKit mit echter Verbindung und Stopp')
  }
  assert.deepEqual(failures,[])
  ok('Keine unerwarteten Seitenfehler oder HTTP-Ziele')
}
try {await run()}
catch(e) {
  console.error(e.name, e.stack?.split('\n').filter(l=>l.includes(' at ')||l.includes('locator(')).slice(0,6), failures)
  for(const c of clients) for(const p of c.pages()) {
    console.error(await p.evaluate(async()=>{
      const pc=window.testPeer
      if(!pc) return 'Kein Peer'
      const stats=await pc.getStats()
      const counts={}
      stats.forEach(s=>{if(s.type.includes('candidate')){
        const key=s.type+' '+(s.state||s.candidateType)+' '+!!s.address?.endsWith('.local')
        counts[key]=(counts[key]||0)+1
      }})
      return [pc.iceConnectionState,pc.connectionState,pc.signalingState,counts,[pc.localDescription,pc.remoteDescription].map(d=>[(d?.sdp.match(/a=candidate:/g)||[]).length,d?.sdp.includes(".local")])]
    }).catch(()=>null))
    console.error(await p.evaluate(()=>['step','detail','state','feedback','viewState'].map(id=>document.getElementById(id)?.textContent?.slice(0,140))).catch(()=>null))
  }
  process.exitCode=1
} finally {
  if(turn) turn.stop()
  for(const c of clients) await c.close()
  for(const s of servers) s.close()
  rmSync(dir,{recursive:true,force:true})
}
