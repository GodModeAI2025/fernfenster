import test from 'node:test'
import assert from 'node:assert/strict'
import {broker,start} from '../server.mjs'
import {once} from 'node:events'

test('Einmalig, undurchsichtige Rollen, abgelaufen, geschlossen',()=>{
  let t=1000
  const {handle:f}=broker(()=>t)
  const host=f({op:'create'})
  const guest=f({op:'join',door:host.door})
  const bad=(input,status)=>assert.throws(()=>f(input),e=>e.status===status)
  bad({op:'join',pin:host.pin},410)
  bad({op:'poll',key:host.door},410)
  bad({op:'poll'},410)
  bad({op:'close',key:host.pin},410)
  bad({op:'post',key:guest.key,sdp:'v=0'},409)
  bad({op:'post',key:host.key,sdp:'broken'},400)
  f({op:'post',key:host.key,sdp:'v=0 offer'})
  bad({op:'post',key:host.key,sdp:'v=0'},409)
  assert.equal(f({op:'poll',key:guest.key}).sdp,'v=0 offer')
  f({op:'post',key:guest.key,sdp:'v=0 answer'})
  assert.equal(f({op:'poll',key:host.key}).sdp,'v=0 answer')
  f({op:'close',key:host.key})
  bad({op:'poll',key:guest.key},410)
  const old=f({op:'create'})
  t+=300000
  bad({op:'join',pin:old.pin},410)
  bad({op:'join',door:old.door},410)
  bad({op:'poll',key:old.key},410)
})
test('HTTP begrenzt Zugriff und speichert keine Antworten im Cache',async t=>{
  const srv=start({port:0})
  t.after(()=>srv.close())
  await once(srv,'listening')
  const base='http://127.0.0.1:'+srv.address().port
  const request=(origin=base,body='{"op":"create"}')=>fetch(base+'/signal',{method:'POST',headers:{origin,'Content-Type':'application/json'},body})
  assert.equal((await request('https://falsch.example')).status,403)
  assert.equal((await request(base,'x'.repeat(96001))).status,413)
  assert.equal((await request(base,'{')).status,400)
  assert.equal((await fetch(base+'/package.json')).status,404)
  const res=await request()
  assert.equal(res.headers.get('cache-control'),'no-store')
  assert.equal(res.status,200)
  let r
  for(let i=0;i<24;i++) r=await request()
  assert.equal(r.status,429)
})
