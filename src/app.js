'use strict'
const $ = id => document.getElementById(id)
const show = (id, yes=true) => { $(id).hidden=!yes }
const put = (id, value) => { $(id).textContent=value }
const click = (id, fn) => { $(id).onclick=fn }
const go = id => { window.scrollTo(0,0); $(id).focus({preventScroll:true}) }
const wait = ms => new Promise(resolve=>setTimeout(resolve,ms))
const hash = async data => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)), n=>n.toString(16).padStart(2,'0')).join('')
const randomID = () => Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
const validID = id => typeof id==='string' && /^[a-f0-9]{32}$/.test(id)
const root = document.documentElement
const brokerEnabled = root.dataset.broker==='on' && location.protocol!=='file:'
const onDevice=root.dataset.local==='on'
const media = navigator.mediaDevices
const hasScreen = !!media?.getDisplayMedia, hasMic = !!media?.getUserMedia
const rtc = !!(isSecureContext && window.RTCPeerConnection?.prototype.createDataChannel && crypto.subtle)
const dark = matchMedia('(prefers-color-scheme: dark)')
let tone = null, active = null, manual = !brokerEnabled, config, toastTimer
let door = /^#anklopfen=([A-Za-z0-9_-]{32})$/.exec(location.hash)?.[1]
if (location.hash) {
  try { history.replaceState(null,'',location.pathname) } catch {}
}
function theme() {
  const night=tone??dark.matches
  root.dataset.tone=night?'night':'day'
  show('light',night)
  show('dark',!night)
  $('theme').setAttribute('aria-label',night?'Helle Darstellung':'Dunkle Darstellung')
}
theme()
dark.addEventListener('change',theme)
click('theme',()=>{ tone=!(tone??dark.matches); theme() })
function notice(message) {
  clearTimeout(toastTimer)
  put('feedback',message)
  show('feedback',!!message)
  toastTimer=setTimeout(()=>show('feedback',false),8500)
}
function dialog(id,title) {
  put('modalTitle',title)
  for(const node of $('modal').children) if(node.tagName!=='DIV') node.hidden=node.id!==id
  $('modal').showModal()
}
click('close',()=>$('modal').close())
click('guide',()=>dialog('instructions','So funktioniert Fernfenster'))
click('diagnose',()=>{
  $('checks').replaceChildren()
  for (const [label,ok,tip] of [
    ['Sicherer Kontext',isSecureContext,'HTTPS oder lokalen Start nutzen'],
    ['WebRTC & Datenkanal',rtc,'Aktuellen Browser mit WebRTC nutzen'],
    ['Bildschirm senden',hasScreen,'Am Desktop versuchen. Hilfe geben bleibt möglich.'],
    ['Mikrofon',hasMic,'Chat verwenden'],
    ['Vollbild',document.fullscreenEnabled,'Fensterfüllende Ansicht verfügbar'],
    ['Einladungsdienst',brokerEnabled,'Manuell verbinden oder mit Node starten'],
    ['Zwischenablage',!!navigator.clipboard?.writeText,'Text von Hand kopieren']
  ]) {
    const row=document.createElement('div'), labelNode=document.createElement('span'), status=document.createElement('b')
    row.className='row'
    labelNode.textContent=label
    status.textContent=ok?'Verfügbar':tip
    if(!ok) status.className='missing'
    row.append(labelNode,status)
    $('checks').append(row)
  }
  dialog('diagnostics','Browser prüfen')
})
click('gateway',()=>{
  const url=root.dataset.gateway
  show('openGateway',!!url)
  if (url) $('openGateway').href=url
  put('gatewayInfo',url ? 'Prüfe vor der Anmeldung die konfigurierte Adresse '+url+' . Stopp in Fernfenster beendet diese separate Verbindung nicht. Melde dich dort selbst ab.' : 'Kein Gateway eingerichtet. Der Betreiber kann beim Start eine eigene HTTPS-Adresse hinterlegen. Es wird keine Verbindung aufgebaut.')
  dialog('desktop','Eigener Desktop')
})
function mode() {
  put('mode',manual?'Manueller Austausch':'Link und Code')
  put('modeInfo', manual?'Angebot und Antwort privat austauschen. Link, Code und QR gibt es mit dem Einladungsdienst.':'Die Verbindung wird über diesen Server vermittelt. WebRTC kann der Gegenstelle deine Netzadresse zeigen.')
  show('network',!onDevice||manual)
  if(onDevice&&!manual) put('modeInfo','Nur auf diesem Rechner. Die Verbindung läuft über den eigens gestarteten lokalen TURN-Dienst. Für zwei Geräte nutze HTTPS oder den manuellen Austausch.')
  put('createText',manual?'Angebot erstellen':'Einladung erstellen')
  put('joinText',manual?'Angebot einfügen':door?'Einladung öffnen':'Code eingeben')
  put('joinHint',door&&!manual?'Eine Einladung liegt vor. Prüfe, von wem sie kommt, bevor du anklopfst.':'Zeige auf dem geteilten Bild, wo es weitergeht, oder erkläre es im Chat.')
  $('automatic').disabled=!brokerEnabled
  put('brokerInfo',brokerEnabled?'Über diesen Server werden bis zu fünf Minuten lang Verbindungsdaten im Speicher vermittelt. Keine Weitergabe an Drittdienste.':'Die Einzeldatei hat keinen Einladungsdienst. Starte im Projektordner „node server.mjs“ und öffne http://127.0.0.1:8787 für Link, QR und Code auf diesem Gerät. Für getrennte Geräte siehe HTTPS-Anleitung.')
  $('create').disabled=$('join').disabled=!rtc
  if(!rtc) put('modeInfo','WebRTC oder sichere Umgebung fehlt. Öffne die Seite über HTTPS oder lokal und prüfe deinen Browser.')
  else if (!hasScreen) $('modeInfo').append(' Dieser Browser kann kein Bild senden. Chat, Notiz und Hilfe geben sind möglich.')
}
mode()
window.addEventListener('hashchange',()=>{
  const next=/^#anklopfen=([A-Za-z0-9_-]{32})$/.exec(location.hash)?.[1]
  if(!next) return
  history.replaceState(null,'',location.pathname)
  if(active) return notice('Einladung ignoriert. Beende zuerst die laufende Sitzung.')
  door=next
  manual=!brokerEnabled
  mode()
})
click('method',()=>dialog('methods','Verbindungsweg'))
click('automatic',()=>{ manual=false; mode(); $('modal').close() })
click('manualMode',()=>{ manual=true; mode(); $('modal').close() })

function resetNetwork() {
  config={iceServers:[]}
  $('settings').reset()
  put('settingsError','')
  put('networkText','Netzwerk')
}
resetNetwork()
click('network',()=>dialog('settings','Netzwerk einrichten'))
click('resetNetwork',resetNetwork)
$('settings').onsubmit=e=>{
  e.preventDefault()
  const stun=$('stun').value.trim(), turn=$('turn').value.trim()
  const username=$('user').value.trim(), credential=$('password').value, relay=$('relay').checked
  const servers=[]
  const problem=msg=>put('settingsError',msg)
  if (stun && !/^stun:[a-z\d.-]+(:\d{1,5})?$/i.test(stun)) return problem('Prüfe die STUN-Adresse.')
  if (turn && !/^turns?:[a-z\d.-]+(:\d{1,5})?(\?transport=(tcp|udp))?$/i.test(turn)) return problem('Prüfe die TURN-Adresse.')
  if ([turn,username,credential,relay].some(Boolean) && !(turn&&username&&credential)) return problem('Für TURN sind Adresse, Benutzer und Passwort nötig.')
  if (stun && !relay) servers.push({urls:stun})
  if (turn) servers.push({urls:turn,username,credential})
  config={iceServers:servers,iceTransportPolicy:relay?'relay':'all'}
  put('networkText',relay?'Nur TURN':servers.length?'Eigenes Netzwerk':'Netzwerk')
  put('settingsError','')
  $('modal').close()
}
$('modal').onclose=()=>{
  const stun=config.iceServers.find(s=>s.urls.startsWith('stun:'))
  const turn=config.iceServers.find(s=>s.username)
  $('stun').value=stun?.urls||''
  $('turn').value=turn?.urls||''
  $('user').value=turn?.username||''
  $('password').value=turn?.credential||''
  $('relay').checked=config.iceTransportPolicy==='relay'
  put('settingsError','')
}
async function copy(id) {
  const value=$(id).value || $(id).textContent
  try { await navigator.clipboard.writeText(value); notice('Kopiert. Nach Gebrauch die Zwischenablage leeren.') }
  catch {
    if ($(id).select) $(id).select()
    else { const range=document.createRange(); range.selectNodeContents($(id)); getSelection().removeAllRanges(); getSelection().addRange(range) }
    notice('Text ist ausgewählt. Bitte von Hand kopieren.')
  }
}
for(const [button,id] of [['copyPin','pin'],['copyUrl','url'],['copyOut','out']]) click(button,()=>copy(id))
function step(s,title,text,panel) {
  if(active!==s) return
  put('step',title)
  put('detail',text)
  for(const id of ['invite','enter','knock','manual','verify']) show(id,id===panel)
  go('step')
}
function resetClock(s,left=300000) {
  s.until=Date.now()+left
  const tick=()=>{
    if(active!==s) return
    const t=Math.ceil((s.until-Date.now())/1000)
    if(t<=0) return stop(s,'Zeit abgelaufen. Bitte eine neue Einladung erstellen.')
    put('timer','Noch '+Math.floor(t/60)+':'+String(t%60).padStart(2,'0')+' Minuten für den Verbindungsaufbau.')
  }
  clearInterval(s.timer)
  s.timer=setInterval(tick,500)
  tick()
}
function start(host) {
  if(active||!rtc) return
  const s=active={host,manual,door,tracks:new Set(),controller:new AbortController(),lines:[],zoom:1,voice:'off',cursor:[.5,.5],generation:0}
  door=undefined
  notice('')
  show('home',false); show('nav',false); show('sessionNav'); show('flow')
  document.body.dataset.live=''
  put('who',host?'Hilfe erhalten':'Hilfe geben')
  put('state','Verbindungsaufbau')
  $('match').checked=false
  $('accept').disabled=true
  $('match').disabled=false
  resetClock(s)
  if (host) {
    step(s,manual?'Angebot vorbereiten':'Einladung vorbereiten','Einen Moment bitte …')
    if(manual) makeOffer(s)
    else createRoom(s)
  } else if (manual) {
    step(s,'Angebot einfügen','Nur von einer bekannten Person übernehmen. Die Antwort enthält auch Netzadressen.','manual')
    show('outBox',false); show('inBox')
    put('inLabel','Angebot'); put('apply','Antwort erstellen')
  } else {
    step(s,'Verbindung anfragen',s.door?'Öffne nur erwartete Einladungen. Nach dem Anklopfen kann die andere Person den Austausch der Netzadressen erlauben.':'Gib den Code der hilfesuchenden Person ein. Nach ihrer Zustimmung werden Verbindungsdaten einschließlich Netzadressen ausgetauscht.','enter')
    show('codeBox',!s.door)
    if(!s.door) $('code').focus()
  }
}
click('create',()=>start(true))
click('join',()=>start(false))
function stop(s,why='Sitzung beendet. Alle Freigaben sind geschlossen.',notify=true) {
  if (!s || active!==s) return
  active=null
  if (notify && s.dc?.readyState==='open') try {s.dc.send('{"type":"bye"}')} catch {}
  for(const track of s.tracks) track.stop()
  s.tracks.clear()
  s.controller.abort()
  release(s)
  for(const id of [s.timer,s.heartbeat,s.pointerTimer,s.connectTimer,s.voiceTimer,s.docTimer]) clearInterval(id)
  s.dc?.close()
  s.pc?.close()
  s.localRelay=s.lease=s.mic=s.door=s.id=null
  for(const id of ['video','sound']) {$(id).pause(); $(id).srcObject=null}
  if(document.fullscreenElement) document.exitFullscreen().catch(()=>{})
  $('stage').classList.remove('expanded')
  clearPicture(s)
  clearFiles(s)
  for(const id of ['message','doc','code','incoming','out','url','file']) $(id).value=''
  for(const id of ['history','pin','sas','selection','connection','detail','state','timer']) put(id,'')
  $('qr').width=246
  resetNetwork()
  $('match').checked=false
  delete document.body.dataset.live
  show('sessionNav',false); show('flow',false); show('room',false); show('nav'); show('home')
  mode()
  go('title')
  notice(why)
}
for(const el of document.querySelectorAll('[data-stop],#stop')) el.onclick=()=>stop(active)
window.addEventListener('pagehide',()=>stop(active))
window.addEventListener('keydown',e=>{
  if(e.key==='Escape' && $('stage').classList.contains('expanded')) $('stage').classList.remove('expanded')
  if(e.altKey && e.shiftKey && e.code==='KeyS') stop(active)
})
