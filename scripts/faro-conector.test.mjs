import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createConnector } from '../connector/faro-whatsapp.mjs'

const jid = '5554999991111@s.whatsapp.net'
const order = extra => ({ company: 'c1', session: 'faro-c1', name: 'EME Spatial', wanted: true, job: null, watch: [], ...extra })
function setup({ sessions = [{ sessionId: 'faro-c1', status: 'CONNECTED' }], exists = true, history = [], send = () => ({ key: { id: 'm1' } }), orders }) {
  const calls = [], reports = []
  const gateway = async (path, body) => {
    calls.push([path, body])
    if (path === 'sessions' && !body) return sessions
    if (path === 'sessions' && body) { sessions.push({ sessionId: body.sessionId, status: 'STOPPED' }); return {} }
    if (path.endsWith('/start')) return {}
    if (path.endsWith('/qr')) return { base64: 'data:image/png;base64,AAAA' }
    if (path === 'sessions/faro-c1') return { me: { id: '5554999990000:3@s.whatsapp.net' } }
    if (path.endsWith('/check')) return { results: [{ exists, jid: exists ? jid : null }] }
    if (path.includes('/send')) return send()
    if (path.startsWith('chat/')) return typeof history === 'function' ? history() : history
    throw Error('rota inesperada ' + path)
  }
  const portal = async report => { reports.push(structuredClone(report)); return { channels: orders.shift() ?? [order()] } }
  return { connector: createConnector({ gateway, portal }), calls, reports }
}
const sends = calls => calls.filter(([path]) => path.includes('/send'))

test('cria a sessão, inicia e devolve o QR ao Faro', async () => {
  const { connector, calls, reports } = setup({ sessions: [], orders: [[order()], [order()]] })
  await connector.tick(); await connector.tick()
  assert.deepEqual(calls.find(([path, body]) => path === 'sessions' && body)[1], { sessionId: 'faro-c1', name: 'Faro · EME Spatial' })
  assert.ok(calls.some(([path]) => path === 'sessions/faro-c1/start'))
  assert.deepEqual(reports[1].channels.c1, { state: 'pairing', qr: 'data:image/png;base64,AAAA' })
})

test('envia uma vez, relata e mostra o número conectado', async () => {
  const job = { phone: '5554999991111', text: 'Olá, Construtora A!' }
  const { connector, calls, reports } = setup({ orders: [[order({ job })], [order()], [order()]] })
  await connector.tick(); await connector.tick(); await connector.tick()
  assert.equal(sends(calls).length, 1)
  assert.deepEqual(sends(calls)[0][1], { message: { text: 'Olá, Construtora A!' } })
  assert.deepEqual(reports[1].results, [{ company: 'c1', phone: '5554999991111', state: 'sent', jid }])
  assert.deepEqual(reports[1].channels.c1, { state: 'connected', number: '5554999990000' })
  assert.deepEqual(reports[2].results, [], 'o que já foi relatado não vai de novo')
})

test('não envia para quem não tem WhatsApp nem para quem já conversou', async () => {
  const job = { phone: '5554999991111', text: 'Olá' }
  let run = setup({ exists: false, orders: [[order({ job })], [order()]] })
  await run.connector.tick(); await run.connector.tick()
  assert.equal(sends(run.calls).length, 0)
  assert.equal(run.reports[1].results[0].state, 'invalid')
  run = setup({ history: [{ fromMe: false, text: 'oi' }], orders: [[order({ job })], [order()]] })
  await run.connector.tick(); await run.connector.tick()
  assert.equal(sends(run.calls).length, 0)
  assert.equal(run.reports[1].results[0].state, 'existing')
})

test('falha antes do envio devolve à fila; falha no envio nunca repete', async () => {
  const job = { phone: '5554999991111', text: 'Olá' }
  let run = setup({ history: () => { throw Error('fora') }, orders: [[order({ job })], [order()]] })
  await run.connector.tick(); await run.connector.tick()
  assert.equal(run.reports[1].results[0].state, 'retry')
  run = setup({ send: () => { throw Error('caiu') }, orders: [[order({ job })], [order()]] })
  await run.connector.tick(); await run.connector.tick()
  assert.equal(sends(run.calls).length, 1)
  assert.equal(run.reports[1].results[0].state, 'failed')
})

test('se o Faro não registrar, o relato é guardado e vai na volta seguinte', async () => {
  const job = { phone: '5554999991111', text: 'Olá' }
  const { connector, reports } = setup({ orders: [[order({ job })]] })
  await connector.tick()
  const failing = createConnector({ gateway: async () => [], portal: async () => { throw Error('HTTP 503') } })
  assert.equal(await failing.tick(), 30_000)
  await connector.tick()
  assert.equal(reports[1].results.length, 1)
})

test('avisa quando o contato respondeu, sem ler nada além disso', async () => {
  const watch = [{ phone: '5554999991111', jid }]
  const { connector, reports } = setup({ history: [{ fromMe: true }, { fromMe: false, text: 'Tenho interesse' }], orders: Array.from({ length: 5 }, () => [order({ watch })]) })
  for (let i = 0; i < 5; i++) await connector.tick()
  assert.deepEqual(reports[4].replies, [{ company: 'c1', phone: '5554999991111' }])
  assert.ok(!JSON.stringify(reports).includes('Tenho interesse'))
})
