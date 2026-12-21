const stale='Einladung abgelaufen, bereits benutzt oder abgelehnt. Bitte eine neue erstellen.'
const failed='Verbindung fehlgeschlagen. Prüft eure Netze und versucht es mit eigenem STUN oder TURN.'
async function api(s,op,extra={}) {
  const close=op==='close'
  const response=await fetch('/signal',{
    method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',credentials:'omit',
    referrerPolicy:'no-referrer',redirect:'error',keepalive:close,
    signal:close?undefined:s.controller.signal,body:JSON.stringify({op,key:s.key,...extra})
  })
  if(!response.ok) throw Object.assign(new Error(),{status:response.status})
  return response.json()
}
function transportError(s,e) {
  stop(s,e.status===410?stale:e.status===429?'Zu viele Anfragen. Bitte kurz warten.':'Einladungsdienst nicht erreichbar. Nutzt den manuellen Austausch.')
}
function release(s) {
  if(s.key) {
    api(s,'close').catch(()=>{})
    s.key=null
  }
}
function drawQR(url) {
  const qr=qrcode(0,'M')
  qr.addData(url)
  qr.make()
  const canvas=$('qr'), n=qr.getModuleCount(), size=8
  canvas.width=canvas.height=(n+8)*size
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='white'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.fillStyle='#171329'
  for(let y=0;y<n;y++) for(let x=0;x<n;x++) if(qr.isDark(y,x)) ctx.fillRect((4+x)*size,(4+y)*size,size,size)
}
async function createRoom(s) {
  try {
    const result=await api(s,'create')
    s.key=result.key
    if(onDevice) s.localRelay=result.localRelay
    if(active!==s) return release(s)
    const url=location.origin+'/#anklopfen='+result.door
    step(s,'Einladung teilen','Sende den Link oder den Einmalcode privat. Die andere Person kann auch den QR-Code scannen. Nur die erste Anfrage kommt durch.','invite')
    put('pin',result.pin.slice(0,5)+' '+result.pin.slice(5))
    $('url').value=url
    drawQR(url)
    show('localOnly',['127.0.0.1','localhost','[::1]'].includes(location.hostname))
    poll(s,'knock')
  } catch(e) {transportError(s,e)}
}
$('enter').onsubmit=async e=>{
  e.preventDefault()
  const s=active
  if(!s || s.busy) return
  const pin=$('code').value.toUpperCase().replace(/[\s-]/g,'')
  if(!s.door&&!/^[2-9A-HJ-NP-Z]{10}$/.test(pin)) return notice('Der Code hat zehn Stellen, ohne 0, 1, I und O.')
  s.busy=true
  try {
    const result=await api(s,'join',s.door?{door:s.door}:{pin})
    s.key=result.key
    if(onDevice) s.localRelay=result.localRelay
    if(active!==s) return release(s)
    resetClock(s,result.left)
    step(s,'Angeklopft','Warte, bis die andere Person den Aufbau erlaubt.')
    poll(s,'offer')
  } catch(e) {transportError(s,e)}
}
async function poll(s,phase) {
  try {
    while(active===s && s.key) {
      const result=await api(s,'poll')
      if(active!==s) return
      if(phase==='knock' && result.guest) {
        step(s,'Jemand klopft an','Erwartest du gerade Hilfe? Beim Verbindungsaufbau werden Netzadressen ausgetauscht. Bildschirm und Mikrofon bleiben aus.','knock')
        phase='approval'
      }
      if(phase==='approval' && s.approved) return
      if((phase==='answer'||phase==='offer') && result.sdp) return acceptSdp(s,result.sdp)
      await wait(850)
    }
  } catch(e) {if(s.key) transportError(s,e)}
}
click('allow',()=>{
  const s=active
  if(!s||s.approved) return
  s.approved=true
  step(s,'Verbindung vorbereiten','Netzwerkwege werden ermittelt …')
  makeOffer(s)
})
function peer(s) {
  const settings=s.localRelay?{iceServers:[s.localRelay],iceTransportPolicy:'relay'}:config
  const pc=s.pc=new RTCPeerConnection({...settings,bundlePolicy:'max-bundle'})
  pc.onconnectionstatechange=()=>{
    if(['failed','disconnected','closed'].includes(pc.connectionState)) stop(s,s.ready?'Verbindung unterbrochen. Freigaben beendet.':failed)
  }
  pc.oniceconnectionstatechange=()=>{
    if(['failed','disconnected','closed'].includes(pc.iceConnectionState)) stop(s,failed)
  }
  pc.ondatachannel=e=>{
    if(s.host || s.dc || e.channel.label!=='fernfenster-1') {e.channel.close();return stop(s,'Unerwarteter Kanal. Sitzung geschlossen.')}
    bind(s,e.channel)
  }
  pc.ontrack=({track})=>{
    if(active!==s) {track.stop();return}
    const key=track.kind==='video'?'remoteVideo':'remoteAudio'
    if(s[key] || (s.host&&track.kind==='video')) return stop(s,'Unerwartete Medienquelle.')
    s[key]=track
    s.tracks.add(track)
    track.onended=()=>stop(s,'Medienverbindung beendet.')
    if(s.ready && s.sharing && key==='remoteVideo') display(track)
  }
  return pc
}
function bind(s,dc) {
  s.dc=dc
  dc.binaryType='arraybuffer'
  dc.onclose=dc.onerror=()=>stop(s,'Die Gegenstelle hat die Verbindung beendet.',false)
  dc.onmessage=event=>receive(s,event.data)
  dc.onopen=()=>connected(s).catch(()=>stop(s,'Prüfzeichen konnten nicht erstellt werden.'))
}
async function gather(s,desc) {
  const pc=s.pc
  await pc.setLocalDescription(desc)
  const deadline=Date.now()+14000
  while(pc.iceGatheringState!=='complete' && active===s && Date.now()<deadline) {
    await wait(100)
  }
  if(active!==s) return
  const sdp=pc.localDescription.sdp
  if (!/^a=candidate:/m.test(sdp)) return stop(s,'Keine Netzwerkroute gefunden. Prüfe WebRTC und die TURN-Einstellungen.')
  if(s.manual) {
    const packet={version:1,type:desc.type,id:s.id,until:s.until,sdp}
    step(s,s.host?'Angebot übermitteln':'Antwort übermitteln','Kopiere den gesamten Text und sende ihn privat über einen vertrauten Kanal. Er enthält Netzadressen. Warte hier auf die andere Person.','manual')
    put('outLabel',s.host?'Dein Angebot':'Deine Antwort')
    $('out').value=JSON.stringify(packet)
    show('outBox')
    show('inBox',s.host)
    put('inLabel','Antwort der helfenden Person')
    put('apply','Antwort übernehmen')
  } else {
    step(s,'Verbindung aufbauen',s.host?'Warte auf die Antwort der helfenden Person.':'Die Verbindung wird geprüft.')
    try {
      await api(s,'post',{sdp})
      if(s.host) poll(s,'answer')
    } catch(e) {if(s.key) transportError(s,e)}
  }
}
async function makeOffer(s) {
  try {
    s.id=randomID()
    const pc=peer(s)
    s.videoSender=pc.addTransceiver('video',{direction:'sendonly'}).sender
    s.audioSender=pc.addTransceiver('audio',{direction:'sendrecv'}).sender
    bind(s,pc.createDataChannel('fernfenster-1'))
    await gather(s,await pc.createOffer())
  } catch {stop(s,failed)}
}
function fingerprints(sdp) {
  const lines=sdp.split(/\r?\n/).filter(l=>/^a=fingerprint:/i.test(l))
  const unique=new Set(lines.map(l=>l.trim().toLowerCase()))
  if(unique.size!==1 || !/^a=fingerprint:sha-256 ([0-9a-f]{2}:){31}[0-9a-f]{2}$/.test([...unique][0])) throw Error()
  return [...unique][0]
}
async function acceptSdp(s,sdp) {
  step(s,'Verbindung prüfen','Warte auf den verschlüsselten Datenkanal …')
  try {
    fingerprints(sdp)
    const pc=s.host?s.pc:peer(s)
    await pc.setRemoteDescription({type:s.host?'answer':'offer',sdp})
    if(active!==s) return
    if(!s.host) {
      const audio=pc.getTransceivers().find(t=>t.receiver.track.kind==='audio')
      audio.direction='sendrecv'
      s.audioSender=audio.sender
      await gather(s,await pc.createAnswer())
    }
    if(active===s && !s.open && (s.host || !s.manual)) s.connectTimer=setTimeout(()=>stop(s,failed),35000)
  } catch {stop(s,'Verbindungsdaten ungültig oder inkompatibel. Erstellt eine neue Einladung.')}
}
$('inBox').onsubmit=e=>{
  e.preventDefault()
  const s=active
  if(!s || s.applying) return
  try {
    const p=JSON.parse($('incoming').value)
    if(p.version!==1 || p.type!==(s.host?'answer':'offer') || !validID(p.id) || !Number.isSafeInteger(p.until) || p.until>Date.now()+330000 || p.sdp.length>65536 || !p.sdp.startsWith('v=0')) throw Error()
    if(s.host && p.id!==s.id || p.until<=Date.now()) return notice('Falsche Sitzung oder abgelaufene Daten. Bitte neuen Text verwenden.')
    fingerprints(p.sdp)
    s.applying=true
    if(!s.host) { s.id=p.id; resetClock(s,p.until-Date.now()) }
    $('incoming').value=''
    acceptSdp(s,p.sdp)
  } catch {notice('Ungültiger Text. Bitte den vollständigen Inhalt der passenden Einladung einfügen.')}
}
async function connected(s) {
  if(active!==s) return
  s.open=true
  s.localRelay=null
  clearTimeout(s.connectTimer)
  release(s)
  const pair=[s.pc.localDescription,s.pc.remoteDescription].sort((a,b)=>a.type==='offer'?-1:1)
  const digest=await hash(new TextEncoder().encode(pair.map(d=>fingerprints(d.sdp)).join('\n')))
  if(active!==s) return
  $('out').value=$('url').value=$('code').value=''
  put('pin','')
  $('qr').width=246
  put('state','Abgleich')
  put('sas',digest.slice(0,12).toUpperCase().match(/.{4}/g).join(' '))
  step(s,'Gleiche Prüfzeichen?','Lest euch diese Zeichen über einen bekannten, unabhängigen Weg vor, etwa am Telefon. Bei Abweichung oder unbekannter Person ablehnen.','verify')
  s.verifiedView=true
  s.lastSeen=Date.now()
  s.heartbeat=setInterval(()=>{
    if(Date.now()-s.lastSeen>30000) return stop(s,'Die Gegenstelle antwortet nicht mehr. Sitzung beendet.')
    send(s,'ping')
  },5000)
}
$('match').onchange=()=>{ $('accept').disabled=!$('match').checked }
click('accept',()=>{
  const s=active
  if(!s?.verifiedView||s.accepted||!$('match').checked) return
  s.accepted=true
  $('match').disabled=$('accept').disabled=true
  put('detail','Deine Zustimmung liegt vor. Warte auf die Gegenstelle.')
  send(s,'accept')
  enterRoom(s)
})
function enterRoom(s) {
  if(active!==s || s.ready || !s.accepted || !s.otherAccepted) return
  s.ready=true
  clearInterval(s.timer)
  show('flow',false); show('room')
  put('roleTitle',s.host?'Hilfe erhalten':'Hilfe geben')
  put('state','Verbunden')
  put('overlayInfo','Zeiger und Markierungen sind nur im Bild von Fernfenster sichtbar. Andere Apps und der Rechner bleiben unberührt.')
  put('connection','WebRTC · Verschlüsselt · '+(onDevice&&!s.manual?'TURN auf diesem Gerät · ':'')+'Geprüft mit '+$('sas').textContent+' · Stopp mit Alt + Umschalt + S')
  put('waitText',s.host?(hasScreen?'Wähle oben den Inhalt zum Teilen. Nichts wird automatisch übertragen.':'Dieser Browser unterstützt keine Bildschirmfreigabe. Nutze Chat oder Notiz.'):'Die andere Person entscheidet, wann sie ein Bild teilt.')
  show('share',s.host&&hasScreen); show('casting',false)
  show('listen',false)
  $('share').disabled=false
  clearPicture(s)
  updateVoice(s)
  updateDoc(s)
  go('roleTitle')
}
function send(s,type,fields={}) {
  if(active!==s) return false
  try {
    if(s.dc.readyState!=='open'||s.dc.bufferedAmount>2097152) throw Error()
    s.dc.send(JSON.stringify({type,...fields}))
    return true
  } catch {stop(s,'Datenkanal unterbrochen. Sitzung beendet.',false); return false}
}
function receive(s,data) {
  if(active!==s) return
  try {
    const time=Date.now()
    if(!s.windowStart||time-s.windowStart>1000) {s.windowStart=time;s.count=0}
    if(++s.count>1600) throw Error()
    s.lastSeen=time
    if(typeof data!=='string') {
      if(!s.ready) throw Error()
      return chunk(s,data)
    }
    if(data.length>55000) throw Error()
    const m=JSON.parse(data)
    if(m.type==='bye') return stop(s,'Die Gegenstelle hat die Sitzung beendet.',false)
    if(m.type==='ping') return
    if(m.type==='accept' && !s.otherAccepted) {s.otherAccepted=true;return enterRoom(s)}
    if(!s.ready) throw Error()
    switch(m.type) {
      case 'chat':
        if(typeof m.text!=='string'||m.text.length>2000) throw Error()
        return message(m.text,false)
      case 'screen':
        if(s.host||s.sharing||!s.remoteVideo) throw Error()
        s.sharing=true
        return display(s.remoteVideo)
      case 'pointer': case 'line': case 'clear': return mark(s,m)
      case 'voice': return voiceMessage(s,m)
      case 'doc': case 'back': return docMessage(s,m)
      case 'file': return fileMessage(s,m)
      default: throw Error()
    }
  } catch {stop(s,'Unerwartete Daten. Sitzung sicherheitshalber beendet.')}
}
function message(text,mine) {
  const p=document.createElement('p'), b=document.createElement('b'), log=$('history')
  b.textContent=mine?'Du':'Gegenstelle'
  p.classList.toggle('mine',mine)
  p.append(b,document.createTextNode(text))
  log.append(p)
  if(log.childElementCount>150) log.firstChild.remove()
  log.scrollTop=log.scrollHeight
  if(!mine && log.getBoundingClientRect().top>innerHeight) notice('Neue Nachricht im Chat.')
}
$('chat').onsubmit=e=>{
  e.preventDefault()
  const text=$('message').value.trim()
  if(text && active?.ready && send(active,'chat',{text})) {message(text,true); $('message').value=''}
}
