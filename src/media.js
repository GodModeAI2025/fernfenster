const video=$('video'), viewport=$('viewport'), canvas=$('marks'), ctx=canvas.getContext('2d')
function clearPicture(s) {
  s.zoom=1
  s.lines=[]
  s.pointer=null
  s.stroke=null
  s.sharing=false
  ctx.clearRect(0,0,canvas.width,canvas.height)
  show('waiting'); show('picture',false); show('restart',false); show('pan',false)
  show('tools',false)
  show('casting',false)
  for(const id of ['plus','zoom','minus','full']) $(id).disabled=true
  put('zoom','100 %')
  put('viewState','Vorschau')
  tool(false)
}
function denied(e,kind) {
  if(['NotAllowedError','AbortError','SecurityError'].includes(e.name)) return kind+' nicht freigegeben. Prüfe bei Bedarf die Browser- und Systemrechte.'
  if(e.name==='NotFoundError') return 'Keine passende Quelle gefunden.'
  return kind+' nicht verfügbar. Prüfe die Quelle und versuche es erneut.'
}
async function acquire(s,kind) {
  const screen=kind==='video'
  const stream=await (screen?media.getDisplayMedia({video:true,audio:false}):media.getUserMedia({video:false,audio:true}))
  const track=stream.getTracks().find(t=>t.kind===kind)
  for (const t of stream.getTracks()) if(t!==track || s!==active) t.stop()
  if(active!==s) return
  if(track?.readyState!=='live') throw Error()
  s.tracks.add(track)
  track.onended=()=>stop(s,screen?'Bildschirmfreigabe beendet. Sitzung geschlossen.':'Mikrofonzugriff beendet. Sitzung geschlossen.')
  return track
}
click('share',async()=>{
  const s=active
  if(!s?.ready||!s.host||s.sharing||$('share').disabled) return
  $('share').disabled=true
  let track
  try {
    track=await acquire(s,'video')
    if(!track) return
    await s.videoSender.replaceTrack(track)
    if(s!==active) return
    s.sharing=true
    show('share',false)
    display(track)
    send(s,'screen')
  } catch(e) {
    track?.stop()
    if(s!==active) return
    $('share').disabled=false
    notice(denied(e,'Bildschirm'))
  }
})
function display(track) {
  video.srcObject=new MediaStream([track])
  video.play().catch(()=>{if(active?.sharing) {show('restart'); show('waiting'); show('picture',false); notice('Wiedergabe blockiert. Bitte im Bild starten.')}})
  show('casting')
  put('casting',active.host?'Bild wird geteilt':'Bild wird empfangen')
  put('viewState','Bild lädt …')
  $('restart').onclick=()=>video.play().catch(()=>notice('Wiedergabe blockiert.'))
}
function fit() {
  const s=active
  if(!s?.sharing||!video.videoWidth||!video.videoHeight||!video.srcObject) return
  const w=viewport.clientWidth, h=viewport.clientHeight
  const scale=Math.min(w/video.videoWidth,h/video.videoHeight)*s.zoom
  const width=scale*video.videoWidth, height=scale*video.videoHeight
  Object.assign($('picture').style,{width:width+'px',height:height+'px',marginLeft:Math.max(0,(w-width)/2)+'px',marginTop:Math.max(0,(h-height)/2)+'px'})
  canvas.width=Math.max(1,Math.round(width*Math.min(2,devicePixelRatio,4096/width,4096/height)))
  canvas.height=Math.max(1,Math.round(height*canvas.width/width))
  paint(s)
}
function pictureReady() {
  const s=active
  if(!s?.sharing||!video.videoWidth||!video.srcObject) return
  show('waiting',false);show('picture')
  show('tools');show('point',!s.host);show('draw',!s.host)
  canvas.classList.toggle('enabled',!s.host&&!s.pan)
  put('viewState',(s.host?'Vorschau':'Live')+' · '+video.videoWidth+' × '+video.videoHeight)
  put('overlayInfo','Markierungen erscheinen nur hier im Bild, nie in anderen Apps. '+(s.host?'Die andere Person kann zeigen und markieren.':'Bild fokussieren und Pfeiltasten zum Zeigen nutzen. Leertaste setzt eine Markierung.'))
  $('full').disabled=false
  zoom(s,0)
}
video.onloadedmetadata=video.onresize=video.onplaying=pictureReady
new ResizeObserver(fit).observe(viewport)
function zoom(s,delta) {
  s.zoom=delta===null?1:Math.max(1,Math.min(3,s.zoom+delta))
  put('zoom',Math.round(s.zoom*100)+' %')
  $('minus').disabled=$('zoom').disabled=s.zoom===1
  $('plus').disabled=s.zoom===3
  show('pan',s.zoom>1 && !s.host)
  if(s.pan && s.zoom===1) tool(false)
  fit()
}
click('plus',()=>zoom(active,.25))
click('minus',()=>zoom(active,-.25))
click('zoom',()=>zoom(active,null))
click('full',async()=>{
  const stage=$('stage')
  if(document.fullscreenElement) return document.exitFullscreen()
  if(stage.classList.contains('expanded')) return stage.classList.remove('expanded')
  if(document.fullscreenEnabled) try {await stage.requestFullscreen();return} catch {}
  if(active?.sharing) stage.classList.add('expanded')
})
function tool(draw,pan=false) {
  if(active) {active.draw=draw;active.pan=pan}
  canvas.classList.toggle('enabled',!!active && !active.host && !pan)
  $('pan').setAttribute('aria-pressed',String(pan))
  $('point').setAttribute('aria-pressed',String(!draw&&!pan))
  $('draw').setAttribute('aria-pressed',String(draw))
}
click('point',()=>tool(false))
click('draw',()=>tool(true))
click('pan',()=>tool(false,true))
function paint(s) {
  const w=canvas.width,h=canvas.height,unit=w/Math.max(1,canvas.getBoundingClientRect().width)
  ctx.clearRect(0,0,w,h)
  ctx.lineCap=ctx.lineJoin='round'
  for(const line of s.lines) {
    ctx.beginPath()
    for(const [x,y] of line) ctx.lineTo(x*w,y*h)
    if(line.length===1) ctx.lineTo(line[0][0]*w+.01,line[0][1]*h)
    ctx.strokeStyle='#352000';ctx.lineWidth=7*unit;ctx.stroke()
    ctx.strokeStyle='#ffcb37';ctx.lineWidth=4*unit;ctx.stroke()
  }
  if(s.pointer) {
    ctx.save()
    ctx.translate(s.pointer[0]*w,s.pointer[1]*h)
    ctx.scale(unit,unit)
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(7,25);ctx.lineTo(12,16);ctx.lineTo(23,13);ctx.closePath()
    ctx.fillStyle='#ff315f';ctx.fill()
    ctx.strokeStyle='white';ctx.lineWidth=2;ctx.stroke()
    ctx.restore()
  }
}
function mark(s,m,local=false) {
  if(!s.sharing||(!s.host && m.type!=='clear' && !local)) return
  if(m.type==='clear') {s.lines=[];s.pointer=null}
  else {
    const {x,y}=m
    if(![x,y].every(v=>Number.isFinite(v)&&v>=0&&v<=1)) throw Error()
    s.cursor=s.pointer=[x,y]
    clearTimeout(s.pointerTimer)
    s.pointerTimer=setTimeout(()=>{if(s===active){s.pointer=null;paint(s)}},3200)
    if(m.type==='line') {
      if(m.start||!s.lines.length||s.lines.at(-1).length>=256) s.lines.push([])
      if(s.lines.length>80) s.lines.shift()
      s.lines.at(-1).push([x,y])
    }
  }
  paint(s)
}
function indicate(s,type,fields={}) {
  mark(s,{...fields,type},true)
  send(s,type,fields)
}
click('clear',()=>indicate(active,'clear'))
function pointer(e,start=false,end=false) {
  const s=active
  if(!s?.sharing||s.host||s.pan||!e.isPrimary) return
  if(start) {canvas.setPointerCapture(e.pointerId);s.stroke=s.draw}
  const now=performance.now()
  if(!start&&!end&&now-s.lastPoint<23) return
  s.lastPoint=now
  const box=canvas.getBoundingClientRect()
  const limit=n=>Math.max(0,Math.min(1,n))
  const x=limit((e.clientX-box.left)/box.width),y=limit((e.clientY-box.top)/box.height)
  indicate(s,s.stroke?'line':'pointer',{x,y,start})
  if(end) s.stroke=false
}
canvas.onpointerdown=e=>pointer(e,true)
canvas.onpointermove=e=>pointer(e)
canvas.onpointerup=e=>pointer(e,false,true)
canvas.onlostpointercapture=()=>{if(active)active.stroke=false}
viewport.onkeydown=e=>{
  const s=active
  if(!s?.sharing||s.host||s.pan) return
  const i=['ArrowLeft','ArrowUp','ArrowRight','ArrowDown',' '].indexOf(e.key)
  if(i<0) return
  e.preventDefault()
  const delta=e.shiftKey ? .1 : .02
  const [x,y]=s.cursor.map((v,k)=>Math.max(0,Math.min(1,v+(k===i?-delta:k+2===i?delta:0))))
  indicate(s,i===4?'line':'pointer',{x,y,start:true})
}

function updateVoice(s) {
  const state=s.voice
  const requested=state==='asked'||state==='incoming'
  show('call',requested)
  show('voice',!requested)
  show('talk',state==='incoming'&&hasMic)
  put('decline',state==='asked'?'Zurückziehen':'Ablehnen')
  put('callText',state==='asked'?'Warte auf Zustimmung. Dein Mikrofon bleibt aus.':hasMic?'Sprachanfrage. Möchtest du dein Mikrofon teilen?':'Kein Mikrofonzugriff möglich.')
  put('voice',({off:hasMic?'Sprache anfragen':'Mikrofon nicht verfügbar',arming:'Mikrofon wird angefragt …',confirm:'Mikrofon freigeben',waiting:'Mikrofon bereit · Abbrechen',on:'Mikrofon aktiv · Stopp'})[state]||'Sprache')
  $('voice').disabled=!hasMic||state==='arming'
  $('voice').classList.toggle('stop',['on','waiting'].includes(state))
}
function moveVoice(s,state) {
  s.voice=state
  updateVoice(s)
  clearTimeout(s.voiceTimer)
  if(!['off','on'].includes(state)) s.voiceTimer=setTimeout(()=>cancelVoice(s),60000)
}
function cancelVoice(s,remote=false) {
  if(active!==s) return
  if(s.voice==='on'||(s.voice==='waiting'&&!remote)) return stop(s,'Sprachfreigabe beendet. Sitzung geschlossen.')
  if(s.voice==='waiting') {
    s.mic.onended=null
    s.mic.stop()
    s.tracks.delete(s.mic)
    s.mic=null
  }
  s.generation++
  if(!remote) send(s,'voice',{op:'no'})
  moveVoice(s,'off')
  notice('Sprachanfrage beendet.')
}
async function enableVoice(s,first) {
  const generation=++s.generation
  moveVoice(s,'arming')
  let track
  try {
    track=await acquire(s,'audio')
    if(!track) return
    if(s.generation!==generation) {track.stop();return}
    if(first) {
      s.mic=track
      moveVoice(s,'waiting')
      send(s,'voice',{op:'ready'})
    } else {
      await s.audioSender.replaceTrack(track)
      if(active!==s || s.generation!==generation) {track.stop();return}
      send(s,'voice',{op:'start'})
      playVoice(s)
    }
  } catch(e) {
    track?.stop()
    if(active!==s || s.generation!==generation) return
    cancelVoice(s)
    notice(denied(e,'Mikrofon'))
  }
}
function playVoice(s) {
  if(active!==s) return
  if(!s.remoteAudio) return stop(s,'Keine gemeinsame Tonspur.')
  moveVoice(s,'on')
  $('sound').srcObject=new MediaStream([s.remoteAudio])
  $('sound').play().catch(()=>{if(s===active)show('listen')})
}
click('listen',()=>$('sound').play().then(()=>show('listen',false)).catch(()=>notice('Ton blockiert. Prüfe die Browserrechte.')))
click('voice',()=>{
  const s=active
  if(!s?.ready||!hasMic) return
  if(s.voice==='confirm') return enableVoice(s,false)
  if(s.voice!=='off') return cancelVoice(s)
  moveVoice(s,'asked')
  send(s,'voice',{op:'ask'})
})
click('talk',()=>{if(active?.voice==='incoming') enableVoice(active,true)})
click('decline',()=>cancelVoice(active))
function voiceMessage(s,{op}) {
  if(op==='no') return cancelVoice(s,true)
  if(op==='ask' && s.voice==='off') return moveVoice(s,'incoming')
  if(op==='ask' && s.voice==='asked') return cancelVoice(s)
  if(op==='ready' && s.voice==='asked') return moveVoice(s,'confirm')
  if(op==='start' && s.voice==='waiting') {
    moveVoice(s,'on')
    s.audioSender.replaceTrack(s.mic).then(()=>playVoice(s)).catch(()=>stop(s,'Ton konnte nicht freigegeben werden.'))
  }
}
