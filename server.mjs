import {createServer as http} from 'node:http'
import {createServer as https} from 'node:https'
import {randomBytes} from 'node:crypto'
import {readFileSync as read} from 'node:fs'
import {pathToFileURL} from 'node:url'

const token = () => randomBytes(24).toString('base64url')
const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
const code = () => Array.from(randomBytes(10), b => alphabet[b % 32]).join('')
const fail = status => { throw Object.assign(new Error(), {status}) }

// One join attempt consumes the invitation. Only the two private role tokens
// can poll. A public door ID can ring once, never read either mailbox.
export function broker(now = Date.now) {
  const rooms = new Map()
  function sweep() {
    for (const [id,r] of rooms) if (now() >= r.until) rooms.delete(id)
  }
  function handle({op, key, door, pin, sdp}) {
    sweep()
    if (op === 'create') {
      if (rooms.size >= 300) fail(503)
      let pin = code()
      while (rooms.has(pin)) pin = code()
      const r = {pin, door:token(), host:token(), until:now()+300000}
      rooms.set(pin, r)
      return {pin, door:r.door, key:r.host}
    }
    const roomsArray = [...rooms.values()]
    if (op === 'join') {
      const r = typeof door === 'string' ? roomsArray.find(r=>r.door===door) : rooms.get(pin)
      if (!r || r.guest) fail(410)
      r.guest = token()
      return {key:r.guest, left:r.until-now()}
    }
    const r = typeof key === 'string' && roomsArray.find(r=>key===r.host || key===r.guest)
    if (!r) fail(410)
    const host = key === r.host
    if (op === 'close') {
      rooms.delete(r.pin)
      return {}
    }
    if (op === 'poll') {
      return host ? {guest:!!r.guest, sdp:r.answer} : {sdp:r.offer}
    }
    if (op !== 'post' || !r.guest || typeof sdp !== 'string' || sdp.length > 65536 || !sdp.startsWith('v=0')) fail(400)
    if (host && !r.offer) r.offer = sdp
    else if (!host && r.offer && !r.answer) r.answer = sdp
    else fail(409)
    return {}
  }
  return {handle,sweep}
}

export function start({host='127.0.0.1', port=8787, origin, tls, gateway, localRelay}={}) {
  const {handle,sweep} = broker()
  const limits = new Map()
  const timer = setInterval(()=>{sweep(); limits.clear()},10000)
  let page = read(new URL('./index.html',import.meta.url),'utf8').replace('data-broker="off"','data-broker="on"')
  if (localRelay) {
    if (origin || tls || host!=='127.0.0.1') throw Error('Lokales TURN ist auf dieses Gerät beschränkt.')
    page=page.replace('data-local="off"','data-local="on"')
  }
  if (gateway) {
    const u = new URL(gateway)
    if (u.protocol!=='https:' || u.username || u.password || u.search || u.hash || !/^\/[\w/-]*$/.test(u.pathname)) throw Error('Nur die HTTPS-Basisadresse von Guacamole ist zulässig.')
    page = page.replace('data-gateway=""','data-gateway="'+u.href+'"')
  }
  if (origin && (new URL(origin).origin!==origin || !origin.startsWith('https://'))) throw Error('ORIGIN muss eine reine HTTPS-Origin sein.')
  if (!origin && host!=='127.0.0.1') throw Error('Außerhalb von localhost wird ORIGIN benötigt.')
  async function serve(req,res) {
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Permissions-Policy','camera=(), microphone=(self), display-capture=(self)')
    res.setHeader('Content-Security-Policy',"frame-ancestors 'none'")
    try {
      const expected = origin || 'http://127.0.0.1:'+server.address().port
      if (req.headers.host !== new URL(expected).host) fail(403)
      if (req.method==='GET' && ['/', '/index.html'].includes(req.url)) {
        res.setHeader('Content-Type','text/html; charset=utf-8')
        return res.end(page)
      }
      if (req.method!=='POST' || req.url!=='/signal') fail(404)
      if (req.headers.origin!==expected || req.headers['content-type']!=='application/json') fail(403)
      const ip=req.socket.remoteAddress
      const count = (limits.get(ip)||0)+1
      if (count>500 || limits.size>10000) fail(429)
      limits.set(ip,count)
      if (Number(req.headers['content-length'])>96000) fail(413)
      let size=0
      const chunks=[]
      for await (const chunk of req) {
        size+=chunk.length
        if (size>96000) fail(413)
        chunks.push(chunk)
      }
      const payload = JSON.parse(Buffer.concat(chunks).toString())
      if (['join','create'].includes(payload?.op)) {
        const n=(limits.get('start:'+ip)||0)+1
        if (n>24) fail(429)
        limits.set('start:'+ip,n)
      }
      const result=handle(payload)
      if(localRelay && (payload.op==='create'||payload.op==='join')) result.localRelay=localRelay
      res.setHeader('Content-Type','application/json')
      res.end(JSON.stringify(result))
    } catch (e) {
      res.writeHead(e.status || 400)
      res.end()
    }
  }
  const server = tls ? https(tls,serve) : http(serve)
  server.requestTimeout=12000
  server.on('close',()=>clearInterval(timer))
  return server.listen(port,host)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const {HOST:host,PORT,ORIGIN:origin,TLS_CERT,TLS_KEY,GUACAMOLE_URL:gateway} = process.env
  const port = Number(PORT || 8787)
  const tls = TLS_CERT || TLS_KEY ? {cert:read(TLS_CERT),key:read(TLS_KEY)} : undefined
  if (tls && !origin) throw Error('TLS benötigt ORIGIN.')
  if (!tls && host && host!=='127.0.0.1') throw Error('Extern nur mit TLS oder lokalem Reverse Proxy starten.')
  start({host,port,origin,tls,gateway}).on('listening',()=>console.log('Fernfenster bereit auf Port',port))
}
