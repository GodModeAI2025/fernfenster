// Optional, explicitly started single-machine mode. No LAN listener.
import {spawn} from 'node:child_process'
import {randomBytes,randomInt} from 'node:crypto'
import {once} from 'node:events'
import {existsSync,mkdirSync,mkdtempSync,rmSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createConnection} from 'node:net'
import {setTimeout as delay} from 'node:timers/promises'
import {start} from './server.mjs'

export const built=resolve('.local/coturn-4.19.2/bin/turnserver')

export async function loopback(executable) {
  mkdirSync('.local',{recursive:true})
  const dir=mkdtempSync(resolve('.local/relay-'))
  const port=randomInt(35000,39000)
  const credential=randomBytes(24).toString('hex')
  const config={urls:'turn:127.0.0.1:'+port+'?transport=tcp',username:'lokal',credential}
  const child=spawn(executable,[
    '-n','--log-file=stdout','--pidfile='+dir+'/turn.pid','--realm=lokal.invalid',
    '--lt-cred-mech','--user=lokal:'+credential,'--listening-ip=127.0.0.1',
    '--relay-ip=127.0.0.1','--no-tls','--no-tcp-relay','--allow-loopback-peers',
    '--denied-peer-ip=0.0.0.0-255.255.255.255','--denied-peer-ip=::-ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff',
    '--allowed-peer-ip=127.0.0.1','--min-port=54100','--max-port=54199',
    '--listening-port='+port,'--relay-threads=1','--total-quota=30'
  ],{cwd:dir,stdio:'ignore'})
  const stop=()=>{if(child.exitCode===null && !child.killed) child.kill()}
  process.once('exit',stop)
  child.once('close',()=>{
    process.off('exit',stop)
    rmSync(dir,{recursive:true,force:true})
  })
  await once(child,'spawn')
  for(let i=0;i<50 && child.exitCode===null;i++) {
    await delay(80)
    if(!existsSync(dir+'/turn.pid')) continue
    const socket=createConnection({host:'127.0.0.1',port})
    try {await once(socket,'connect');return {config,stop,child}}
    catch {} finally {socket.destroy()}
  }
  stop()
  throw Error('Lokaler TURN-Dienst nicht verfügbar.')
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const executable=process.env.COTURN_PATH||built
  if(!existsSync(executable)) throw Error('coturn fehlt. COTURN_PATH setzen oder mit npm start ohne lokales Relay starten.')
  const relay=await loopback(resolve(executable))
  const server=start({port:8787,localRelay:relay.config})
  server.on('listening',()=>console.log('Auf diesem Rechner mit lokalem TURN verfügbar unter http://127.0.0.1:8787/ · Beenden mit Ctrl+C'))
  function shutdown() {
    relay.stop()
    server.close()
    server.closeAllConnections()
  }
  relay.child.once('exit',shutdown)
  process.once('SIGINT',shutdown)
  process.once('SIGTERM',shutdown)
}
