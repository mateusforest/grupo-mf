import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { homedir } from 'node:os'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { createServer } from 'node:net'
import { gzipSync } from 'node:zlib'
import { createClient } from '@supabase/supabase-js'
import { seal, unseal } from '../lib/trading/bridge-wire.mjs'
import { permitted } from '../lib/trading/desk-policy.mjs'
import { desktopChart } from './tradingview-chart.mjs'

// Windows can leave a child alive when Task Scheduler stops the wrapper.
// Keep exactly one subscriber able to accept commands per station.
const instance = createServer(socket => socket.destroy())
instance.on('error', error => process.exit(error.code === 'EADDRINUSE' ? 0 : 1))
await new Promise(resolve => instance.listen('\\\\.\\pipe\\grupo-mf-trading-bridge-v1', resolve))
const token = process.env.MF_STATION_TOKEN
delete process.env.MF_STATION_TOKEN
const bootstrap = await fetch('https://www.groupmf.com.br/api/trading/bridge', {
  method:'POST', headers:{ Authorization:'Bearer ' + token }, redirect:'error', signal:AbortSignal.timeout(12000),
})
if (!bootstrap.ok) throw new Error('Estação sem autorização: ' + bootstrap.status)
const {url, anonKey, key, topic} = await bootstrap.json()
const db = createClient(url, anonKey, {auth:{persistSession:false,autoRefreshToken:false}})
const channel = db.channel(topic, {config:{broadcast:{ack:true}}})
const recent = new Map()
const candles = new Map()
let active = 0

async function execute(command) {
  const {method, path, body} = command
  if (method === 'GET' && path === 'director:ventra-flow') {
    const image = await readFile(join(process.env.LOCALAPPDATA, 'GrupoMF', 'Conectores', 'ventra-mini-trajetorias.png'))
    return {status:200, text:image.toString('base64')}
  }
  if (method === 'GET' && ['desk:view', 'desk:placar'].includes(path)) {
    const file = path === 'desk:view' ? 'desk.html' : 'placar.html'
    return {status:200, text:await readFile(join(process.argv[2],file),'utf8')}
  }
  if (!permitted(method, path, body)) return {status:403,text:'{"detail":"Comando indisponível"}'}
  if (path === '/api/tradingview/chart') return desktopChart(method === 'POST' ? body : null)
  if (path.startsWith('/api/replay-candles/')) {
    const id = path.split('/').at(-1)
    if (!candles.has(id)) {
      if (candles.size >= 4) candles.delete(candles.keys().next().value)
      const python = join(homedir(),'trading','envs','quant','Scripts','python.exe')
      const script = fileURLToPath(new URL('./replay-candles.py',import.meta.url))
      candles.set(id, promisify(execFile)(python,['-I',script,id],{windowsHide:true,timeout:18000,maxBuffer:6200000})
        .then(({stdout}) => ({status:200,text:stdout.trim()}))
        .catch(error => { candles.delete(id); throw error }))
    }
    return candles.get(id)
  }
  const resp = await fetch('http://127.0.0.1:8765' + path, {method, redirect:'error', signal:AbortSignal.timeout(18000),
    headers:{'Content-Type':'application/json'},body:body ? JSON.stringify(body) : undefined})
  const text = await resp.text()
  if (text.length > 6200000) return {status:413,text:'{"detail":"Resposta excede o limite do painel."}'}
  return {status:resp.status,text}
}

channel.on('broadcast',{event:'request'}, async ({payload}) => {
  const {id, box} = payload ?? {}
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id) || typeof box !== 'string' || box.length > 6000 || recent.has(id)) return
  let command
  try { command = JSON.parse(unseal(key,id,box).toString()) } catch { return }
  const now = Date.now()
  if (!Number.isFinite(command.expires) || command.expires < now || command.expires > now + 60000) return
  for (const [request,expires] of recent) if (expires < now) recent.delete(request)
  recent.set(id,command.expires)
  let result
  if (active >= 24) result = {status:429,text:'{"detail":"Estação ocupada."}'}
  else {
    active++
    try { result = await execute(command) }
    catch { result = {status:502,text:'{"detail":"A API local não respondeu."}'} }
    finally { active-- }
  }
  const data = gzipSync(Buffer.from(JSON.stringify(result)))
  const size = 48000, n = Math.ceil(data.length / size)
  for (let i = 0; i < n; i++) {
    const box = seal(key,[id,i,n].join('/'),data.subarray(i * size,(i + 1) * size))
    if (await channel.send({type:'broadcast',event:'answer',payload:{id,i,n,box}}) !== 'ok') break
  }
}).subscribe(status => {
  if (status === 'SUBSCRIBED') console.log('Canal da mesa conectado.')
  if (['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(status)) process.exit(1)
})
