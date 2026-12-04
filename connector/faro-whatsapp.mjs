// Conector do Faro com o WA-AKG. Roda no computador onde o WA-AKG está, sem dependências.
// A cada volta: conta ao Faro o estado de cada número e o que foi enviado, e cumpre o que o Faro mandar
// (parear um número, enviar UMA mensagem, vigiar respostas). Quem decide o que enviar é sempre o Faro.
//
//   node --env-file=faro.env connector/faro-whatsapp.mjs
//   WA_AKG_URL=http://127.0.0.1:38741  WA_AKG_API_KEY=...  FARO_CONNECTOR_KEY=...  [FARO_URL=https://www.groupmf.com.br]
import { pathToFileURL } from 'node:url'

const QR = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/

export function createConnector({ gateway, portal, now = Date.now, log = () => {} }) {
  const status = {}        // empresa -> { state, qr, number }
  const started = {}       // sessão -> hora do último pedido de início
  let results = [], replies = [], round = 0

  async function pairing(order) {
    const session = encodeURIComponent(order.session)
    const rows = await gateway('sessions')
    let row = rows.find(item => item.sessionId === order.session)
    if (!row) {
      if (!order.wanted) return { state: 'idle' }
      await gateway('sessions', { sessionId: order.session, name: 'Faro · ' + (order.name || order.company) })
      row = { status: 'STOPPED' }
    }
    if (row.status === 'CONNECTED') {
      const details = await gateway('sessions/' + session).catch(() => null)
      return { state: 'connected', number: String(details?.me?.id || '').match(/^(\d+)(?::\d+)?@s\.whatsapp\.net$/)?.[1] || '' }
    }
    if (!order.wanted) return { state: 'idle' }
    // O WA-AKG só mostra o QR depois de iniciar a sessão; não insistir mais de uma vez a cada 20 segundos.
    if (['STOPPED', 'LOGGED_OUT'].includes(row.status) && now() - (started[order.session] || 0) > 20_000) {
      await gateway('sessions/' + session + '/start', { importHistory: false })
      started[order.session] = now()
    }
    try {
      const qr = await gateway('sessions/' + session + '/qr')
      return QR.test(qr?.base64 || '') ? { state: 'pairing', qr: qr.base64 } : { state: 'waiting' }
    } catch (error) {
      if (error.gatewayStatus === 404 || error.gatewayStatus === 400) return { state: 'waiting' }
      throw error
    }
  }

  async function deliver(order) {
    const session = encodeURIComponent(order.session), { phone, text } = order.job
    const result = { company: order.company, phone, state: 'retry' }
    let jid
    try {
      // Antes do envio, qualquer falha devolve o contato à fila.
      const check = await gateway('chat/' + session + '/check', { numbers: [phone] })
      const found = check?.results?.[0]
      if (!found?.exists || typeof found.jid !== 'string') return { ...result, state: 'invalid' }
      jid = found.jid
      const history = await gateway('chat/' + session + '/' + encodeURIComponent(jid))
      if (!Array.isArray(history)) return result
      // Quem já conversou com este número não recebe mensagem de primeiro contato.
      if (history.length) return { ...result, state: 'existing', jid }
    } catch { return result }
    try {
      // A partir daqui a mensagem pode ter saído: nunca tentar de novo.
      const sent = await gateway('messages/' + session + '/' + encodeURIComponent(jid) + '/send', { message: { text } })
      return { ...result, state: sent?.key?.id ? 'sent' : 'failed', jid }
    } catch { return { ...result, state: 'failed', jid } }
  }

  async function watch(order) {
    const session = encodeURIComponent(order.session)
    for (const item of order.watch) {
      try {
        const history = await gateway('chat/' + session + '/' + encodeURIComponent(item.jid))
        if (Array.isArray(history) && history.some(message => message && message.fromMe === false))
          replies.push({ company: order.company, phone: item.phone })
      } catch { /* Tenta de novo na próxima vigia. */ }
    }
  }

  /** Uma volta. Devolve em quantos milissegundos fazer a próxima. */
  async function tick() {
    round++
    const sending = { results, replies }
    let orders
    try { orders = await portal({ channels: status, ...sending }) }
    catch (error) { log('Faro não respondeu: ' + error.message); return 30_000 }
    // O Faro registrou: o que foi relatado não precisa ir de novo.
    results = results.filter(item => !sending.results.includes(item))
    replies = replies.filter(item => !sending.replies.includes(item))
    for (const order of Array.isArray(orders?.channels) ? orders.channels : []) {
      if (order.job) {
        const result = await deliver(order)
        results.push(result)
        log(order.company + ': ' + result.state)
      }
      try { status[order.company] = await pairing(order) }
      catch (error) { status[order.company] = { state: 'idle' }; log(order.company + ': WA-AKG ' + error.message) }
      if (order.watch?.length && round % 4 === 0) await watch(order)
    }
    for (const company of Object.keys(status)) if (!orders?.channels?.some(order => order.company === company)) delete status[company]
    const busy = results.length || Object.values(status).some(item => ['waiting', 'pairing'].includes(item.state))
    return busy ? 4_000 : 15_000
  }
  return { tick }
}

function fromEnv(env = process.env) {
  const origin = new URL(env.WA_AKG_URL || 'http://127.0.0.1:38741')
  // A chave do WA-AKG só pode sair para o próprio computador.
  if (origin.origin !== 'http://127.0.0.1:38741' && origin.origin !== 'http://gateway:3000') throw Error('O conector só fala com o WA-AKG na rede privada.')
  const faro = new URL(env.FARO_URL || 'https://www.groupmf.com.br')
  if (faro.protocol !== 'https:') throw Error('O endereço do Faro precisa ser HTTPS.')
  if (!env.WA_AKG_API_KEY || !/^[A-Za-z0-9+/=_-]{43,64}$/.test(env.FARO_CONNECTOR_KEY || '')) throw Error('Configuração incompleta: confira WA_AKG_API_KEY e FARO_CONNECTOR_KEY.')
  async function gateway(path, body) {
    const response = await fetch(new URL('/api/' + path, origin), {
      method: body ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(11_000),
      headers: { 'X-API-Key': env.WA_AKG_API_KEY, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    })
    if (!response.ok) { await response.body?.cancel(); throw Object.assign(Error('HTTP ' + response.status), { gatewayStatus: response.status }) }
    const payload = await response.json()
    if (payload.status === false) throw Error('operação recusada')
    return payload.data ?? payload
  }
  async function portal(report) {
    const response = await fetch(new URL('/api/faro/whatsapp/connector', faro), {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15_000),
      headers: { authorization: 'Bearer ' + env.FARO_CONNECTOR_KEY, 'content-type': 'application/json' },
      body: JSON.stringify(report),
    })
    if (!response.ok) { await response.body?.cancel(); throw Error('HTTP ' + response.status) }
    return response.json()
  }
  return { gateway, portal }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const stamp = () => new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })
  const connector = createConnector({ ...fromEnv(), log: message => console.log(stamp() + ' · ' + message) })
  console.log(stamp() + ' · Conector do Faro iniciado.')
  for (;;) {
    let wait = 30_000
    try { wait = await connector.tick() } catch (error) { console.log(stamp() + ' · Falha: ' + error.message) }
    await new Promise(resolve => setTimeout(resolve, wait))
  }
}
