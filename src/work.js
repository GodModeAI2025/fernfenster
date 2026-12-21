// The owner lends a single edit lease. Every update is bound to this grant.
// Returning or revoking it invalidates queued edits from earlier grants.
const doc=$('doc')
function updateDoc(s) {
  const editing=s.host?!s.lease:!!s.lease
  show('grant',s.host&&!s.lease)
  show('revoke',s.host&&!!s.lease)
  show('giveBack',!s.host&&!!s.lease)
  show('docArea',s.host||!!s.lease)
  doc.readOnly=!editing
  $('up').disabled=$('down').disabled=!editing
  put('docInfo',s.host?(s.lease?'Die andere Person bedient nur diese Notiz. Widerrufen beendet ihren Zugriff sofort.':'Privater Entwurf. Die Freigabe übergibt den gesamten Text, Auswahl und Navigation bis zum Widerruf.'):(s.lease?'Du bedienst jetzt nur diese Notiz. Text, Auswahl und Scrollposition werden übertragen.':'Die andere Person kann dir ihre Notiz zur Bearbeitung übergeben.'))
  describeSelection()
}
function describeSelection() {
  const from=doc.selectionStart,to=doc.selectionEnd
  put('selection',from===to?'Position '+(from+1):'Auswahl '+(from+1)+'–'+to)
}
function snapshot(s) {
  return {id:s.lease,text:doc.value,from:doc.selectionStart,to:doc.selectionEnd,scroll:doc.scrollTop/Math.max(1,doc.scrollHeight-doc.clientHeight)}
}
function changed() {
  const s=active
  if(!s?.ready || doc.readOnly) return
  describeSelection()
  if(!s.lease||s.host||s.docTimer) return
  s.docTimer=setTimeout(()=>{
    s.docTimer=null
    if(s===active && s.lease) send(s,'doc',snapshot(s))
  },65)
}
for (const event of ['input','select','keyup','pointerup','scroll','selectionchange']) doc.addEventListener(event,changed)
function navigate(end) {
  const at=end?doc.value.length:0
  doc.focus();doc.setSelectionRange(at,at)
  doc.scrollTop=end?doc.scrollHeight:0
  changed()
}
click('up',()=>navigate(false))
click('down',()=>navigate(true))
click('grant',()=>{
  const s=active
  if(!s?.host||s.lease) return
  s.lease=randomID()
  send(s,'doc',snapshot(s))
  updateDoc(s)
})
function endLease(s) {
  clearTimeout(s.docTimer)
  s.docTimer=null
  s.lease=null
  if(!s.host) doc.value=''
  updateDoc(s)
}
function revoke() {
  const s=active
  if(!s?.lease) return
  if(!s.host) send(s,'doc',snapshot(s))
  send(s,'back',{id:s.lease})
  endLease(s)
}
click('giveBack',revoke)
click('revoke',revoke)
function docMessage(s,m) {
  if(!validID(m.id)) throw Error()
  if(m.type==='back') {
    if(s.lease===m.id) {endLease(s);notice(s.host?'Bedienung zurückgegeben.':'Die Freigabe der Notiz wurde widerrufen.')}
    return
  }
  if(s.host && (!s.lease||s.lease!==m.id)) return
  if(!s.host && s.lease) throw Error()
  if(typeof m.text!=='string'||m.text.length>8000||!Number.isInteger(m.from)||!Number.isInteger(m.to)||m.from<0||m.from>m.to||m.to>m.text.length||!Number.isFinite(m.scroll)) throw Error()
  if(!s.host) {
    s.lease=m.id
    updateDoc(s)
    notice('Du kannst jetzt die Notiz bearbeiten.')
  }
  doc.value=m.text
  doc.setSelectionRange(m.from,m.to)
  doc.scrollTop=Math.min(1,Math.max(0,m.scroll))*(doc.scrollHeight-doc.clientHeight)
  describeSelection()
}

// One incoming and one outgoing transfer at most. Ordered messages bind
// chunks to their accepted offer. Never open or render transferred content.
const MAX=16*1024*1024, CHUNK=16384
const safeName=name=>name.replace(/[\x00-\x1f\x7f/\\:*?"<>|\u202a-\u202e\u2066-\u2069]/g,'_').replace(/^\.+/,'_').slice(-150)
const bytes=n=>n.toLocaleString('de-DE')+' Byte'
function clearOut(s,text='') {
  s.outgoing=null
  $('pick').disabled=$('file').disabled=false
  put('picked','')
  $('file').value=''
  $('offerFile').disabled=true
  show('cancelFile',false)
  put('sendStatus',text)
}
function clearIn(s) {
  if(s.incoming?.url) URL.revokeObjectURL(s.incoming.url)
  s.incoming=null
  $('save').removeAttribute('href')
  $('save').removeAttribute('download')
  show('receiveFile',false)
  put('filename','');put('receiveStatus','')
}
function clearFiles(s) {clearIn(s);clearOut(s)}
click('pick',()=>$('file').click())
$('file').onchange=()=>{
  const f=$('file').files[0]
  put('picked',f?safeName(f.name):'')
  $('offerFile').disabled=!f||f.size>MAX
  put('sendStatus',f?(f.size>MAX?'Datei zu groß. Höchstens 16 MiB.':bytes(f.size)+' · Noch nicht angeboten.'):'')
}
click('offerFile',()=>{
  const s=active,f=$('file').files[0]
  if(!s?.ready || s.outgoing || !f || f.size>MAX) return
  const id=randomID()
  s.outgoing={id,f}
  $('pick').disabled=$('file').disabled=$('offerFile').disabled=true
  show('cancelFile')
  put('sendStatus','Angeboten. Warte auf Annahme.')
  send(s,'file',{op:'offer',id,name:safeName(f.name),size:f.size})
})
click('cancelFile',()=>{
  const s=active
  if(!s?.outgoing) return
  send(s,'file',{op:'cancel',id:s.outgoing.id})
  clearOut(s,'Angebot zurückgezogen.')
})
click('take',()=>{
  const s=active, file=s?.incoming
  if(!file||file.accepted) return
  notice('')
  file.accepted=true
  file.buffer=new Uint8Array(file.size)
  file.offset=0
  show('take',false)
  put('reject','Abbrechen')
  put('receiveStatus','Angenommen. Warte auf Daten.')
  send(s,'file',{op:'accept',id:file.id})
})
click('reject',()=>{
  const s=active
  if(!s?.incoming) return
  notice('')
  send(s,'file',{op:'reject',id:s.incoming.id})
  clearIn(s)
})
click('discard',()=>clearIn(active))
async function transmit(s,file) {
  try {
    const data=await file.f.arrayBuffer()
    const digest=await hash(data)
    if(data.byteLength!==file.f.size) throw Error()
    for(let i=0;i<data.byteLength;i+=CHUNK) {
      while(active===s && s.outgoing===file && s.dc.bufferedAmount>262144) await wait(35)
      if(active!==s || s.outgoing!==file) return
      s.dc.send(data.slice(i,i+CHUNK))
      put('sendStatus','Sende '+Math.min(100,Math.floor((i+CHUNK)*100/data.byteLength))+' %')
    }
    if(active!==s || s.outgoing!==file) return
    file.sent=true
    send(s,'file',{op:'finish',id:file.id,digest})
    put('sendStatus','Prüfung auf der Gegenseite …')
  } catch {
    if(active===s && s.outgoing===file) {
      send(s,'file',{op:'cancel',id:file.id})
      clearOut(s,'Datei konnte nicht gesendet werden.')
    }
  }
}
function chunk(s,data) {
  const f=s.incoming
  if(!f?.accepted) return // an already queued block may follow a local cancellation
  if(!(data instanceof ArrayBuffer)||f.checking||data.byteLength!==Math.min(CHUNK,f.size-f.offset)||!data.byteLength) throw Error()
  f.buffer.set(new Uint8Array(data),f.offset)
  f.offset+=data.byteLength
  put('receiveStatus','Empfange '+Math.round(100*f.offset/f.size)+' %')
}
async function finish(s,file,digest) {
  try {
    if(await hash(file.buffer)!==digest) throw Error()
    if(s!==active || file!==s.incoming) return
    file.url=URL.createObjectURL(new Blob([file.buffer],{type:'application/octet-stream'}))
    delete file.buffer
    $('save').href=file.url
    $('save').download=file.name
    show('reject',false);show('save');show('discard')
    put('receiveStatus','Vollständig · SHA-256 stimmt überein. Inhalt nicht auf Schadsoftware geprüft.')
    send(s,'file',{op:'done',id:file.id})
  } catch {if(active===s && file===s.incoming) stop(s,'Dateiprüfung fehlgeschlagen. Daten verworfen.')}
}
function fileMessage(s,m) {
  if(!validID(m.id)) throw Error()
  const file=s.incoming, out=s.outgoing
  if(m.op==='offer') {
    if(typeof m.name!=='string'||!m.name||m.name.length>150||!Number.isInteger(m.size)||m.size<0||m.size>MAX) throw Error()
    if(file) return send(s,'file',{op:'reject',id:m.id})
    s.incoming={id:m.id,size:m.size,name:safeName(m.name)}
    put('filename',s.incoming.name)
    put('receiveStatus',bytes(m.size)+' · Möchtest du diese Datei empfangen?')
    put('reject','Ablehnen')
    show('receiveFile');show('take');show('reject');show('save',false);show('discard',false)
    notice('Neues Dateiangebot. Prüfe den Dateinamen.')
  } else if(m.op==='accept' && out?.id===m.id && !out.started) {
    out.started=true
    transmit(s,out)
  } else if(m.op==='reject' && out?.id===m.id) clearOut(s,'Abgelehnt oder Empfang belegt.')
  else if(m.op==='cancel' && file?.id===m.id) {clearIn(s); notice('Angebot zurückgezogen.')}
  else if(m.op==='done' && out?.id===m.id && out.sent) clearOut(s,'Empfangen und geprüft.')
  else if(m.op==='finish' && file?.id===m.id && file.accepted && !file.checking) {
    if(file.offset!==file.size) throw Error()
    file.checking=true
    finish(s,file,m.digest)
  }
}
