// Número de WhatsApp do Faro, um por empresa, ligado pelo WA-AKG.
// O Faro (na nuvem) não alcança o WA-AKG, que só atende no computador do dono. Por isso um
// conector roda ao lado do WA-AKG, pergunta ao Faro o que fazer e devolve o que aconteceu.
// Aqui ficam só as regras, em funções puras, para poder testar.

export const DAILY_DEFAULT = 20
export const DAILY_MAX = 40
export const GAP_MS = 60_000 // uma mensagem por minuto, por número
export const ONLINE_MS = 90_000
const QUEUE_LIMIT = 1000
const LOG_LIMIT = 3000
const WATCH_DAYS = 14
const STATES = ['idle', 'waiting', 'pairing', 'connected']
const RESULTS = ['sent', 'failed', 'existing', 'invalid', 'retry']

const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '')
const validId = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(value)
const fail = message => { throw Object.assign(Error(message), { expected: true }) }

export const blank = () => ({ channels: {}, seen: '' })

/** Telefone brasileiro dentro de um texto de contato, só com dígitos e com o 55. Vazio quando não há. */
export function phoneOf(contact) {
  const match = String(contact || '').match(/(?<!\d)(?:\+?55[\s.-]*)?\(?\d{2}\)?[\s.-]*9?[\s.-]*\d{4}[\s.-]*\d{4}(?!\d)/)
  if (!match) return ''
  const digits = match[0].replace(/\D/g, '')
  return digits.length < 12 ? '55' + digits : digits
}

export const sessionFor = company => 'faro-' + company

// Dia e hora em São Paulo (UTC-3, sem horário de verão).
const local = now => new Date(now - 3 * 3600_000)
const dayOf = now => local(now).toISOString().slice(0, 10)
/** Só de segunda a sexta, das 8h às 19h: mensagem comercial fora de hora queima o número. */
export function openHours(now) {
  const date = local(now), weekday = date.getUTCDay(), hour = date.getUTCHours()
  return weekday >= 1 && weekday <= 5 && hour >= 8 && hour < 19
}

function channelOf(state, company, create = false) {
  if (!validId(company)) fail('Empresa inválida.')
  state.channels ??= {}
  if (!state.channels[company] && create) {
    if (Object.keys(state.channels).length >= 100) fail('Limite de números atingido.')
    state.channels[company] = { name: '', wanted: false, state: 'idle', qr: '', number: '', message: '', enabled: false,
      daily: DAILY_DEFAULT, queue: [], log: [], lastSent: 0 }
  }
  return state.channels[company] ?? null
}

const sentToday = (channel, now) => channel.log.filter(row =>
  ['sent', 'unconfirmed', 'replied'].includes(row.state) && dayOf(Date.parse(row.at)) === dayOf(now)).length

/** O que a tela do Faro mostra sobre o número de uma empresa. */
export function ownerView(state, company, now) {
  const channel = channelOf(state, company)
  const online = Boolean(state.seen) && now - Date.parse(state.seen) < ONLINE_MS
  if (!channel) return { online, wanted: false, state: 'idle', qr: '', number: '', message: '', enabled: false,
    daily: DAILY_DEFAULT, queued: 0, sentToday: 0, open: openHours(now), contacts: [] }
  return {
    online, wanted: channel.wanted, state: online ? channel.state : 'idle', qr: online && channel.state === 'pairing' ? channel.qr : '',
    number: channel.number, message: channel.message, enabled: channel.enabled, daily: channel.daily,
    queued: channel.queue.length, sentToday: sentToday(channel, now), open: openHours(now),
    contacts: [...channel.queue.map(row => ({ phone: row.phone, name: row.name, state: 'queued', at: '' })),
      ...channel.log.map(row => ({ phone: row.phone, name: row.name, state: row.state, at: row.at }))],
  }
}

/** Pedidos do dono na tela. Devolve um resumo para a mensagem de confirmação. */
export function ownerAction(state, input, now) {
  const op = input?.op
  const channel = channelOf(state, input?.company, op === 'connect')
  if (!channel) fail('Conecte o número desta empresa primeiro.')
  if (op === 'connect') {
    channel.name = text(input.name, 120) || channel.name
    channel.wanted = true
    return {}
  }
  if (op === 'disconnect') {
    // Parar a captação junto: sem número, a fila não pode andar.
    channel.wanted = false; channel.enabled = false; channel.qr = ''
    return {}
  }
  if (op === 'campaign') {
    const message = text(input.message, 700), daily = Number(input.daily)
    if (!Number.isInteger(daily) || daily < 1 || daily > DAILY_MAX) fail('O limite por dia vai de 1 a ' + DAILY_MAX + '.')
    if (input.enabled && !message) fail('Escreva a mensagem antes de ligar a captação.')
    channel.message = message; channel.daily = daily; channel.enabled = Boolean(input.enabled)
    return {}
  }
  if (op === 'queue') {
    if (!Array.isArray(input.leads) || input.leads.length > QUEUE_LIMIT) fail('Lista de contatos inválida.')
    let added = 0, noPhone = 0, repeated = 0
    for (const lead of input.leads) {
      const phone = phoneOf(lead?.contact), name = text(lead?.name, 140)
      if (!phone || !name) { noPhone++; continue }
      // Cada telefone é procurado uma vez só, para sempre.
      if (channel.queue.some(row => row.phone === phone) || channel.log.some(row => row.phone === phone)) { repeated++; continue }
      if (channel.queue.length >= QUEUE_LIMIT) break
      channel.queue.push({ phone, name }); added++
    }
    return { added, noPhone, repeated }
  }
  if (op === 'clear') {
    const removed = channel.queue.length
    channel.queue = []
    return { removed }
  }
  fail('Pedido desconhecido.')
}

/**
 * Uma volta do conector: grava o que ele viu e fez, e devolve o que fazer agora.
 * O contato sai da fila ANTES do envio: mesmo um envio duvidoso nunca é repetido.
 */
export function connectorSync(state, report, now) {
  state.channels ??= {}
  state.seen = new Date(now).toISOString()
  const seen = report?.channels && typeof report.channels === 'object' ? report.channels : {}
  for (const [company, info] of Object.entries(seen)) {
    const channel = state.channels[company]
    if (!channel || !info || typeof info !== 'object') continue
    channel.state = STATES.includes(info.state) ? info.state : 'idle'
    channel.qr = channel.state === 'pairing' && typeof info.qr === 'string' && info.qr.length <= 30_000 &&
      /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(info.qr) ? info.qr : ''
    channel.number = /^\d{8,15}$/.test(info.number || '') ? info.number : channel.state === 'connected' ? channel.number : ''
  }
  for (const result of Array.isArray(report?.results) ? report.results.slice(0, 200) : []) {
    const channel = state.channels[result?.company]
    const row = channel?.log.find(item => item.phone === result.phone && item.state === 'unconfirmed')
    if (!row || !RESULTS.includes(result.state)) continue
    if (result.state === 'retry') {
      // O conector desistiu antes de falar com o WhatsApp: o contato volta para o começo da fila.
      channel.log.splice(channel.log.indexOf(row), 1)
      channel.queue.unshift({ phone: row.phone, name: row.name })
      continue
    }
    row.state = result.state
    if (typeof result.jid === 'string' && /^[0-9]{6,20}@(s\.whatsapp\.net|lid)$/.test(result.jid)) row.jid = result.jid
  }
  for (const reply of Array.isArray(report?.replies) ? report.replies.slice(0, 200) : []) {
    const row = state.channels[reply?.company]?.log.find(item => item.phone === reply.phone && item.state === 'sent')
    if (row) { row.state = 'replied'; row.repliedAt = new Date(now).toISOString() }
  }
  const orders = []
  for (const [company, channel] of Object.entries(state.channels)) {
    const order = { company, session: sessionFor(company), name: channel.name, wanted: channel.wanted, job: null, watch: [] }
    const ready = channel.wanted && channel.state === 'connected'
    if (ready && channel.enabled && channel.message && channel.queue.length && openHours(now) &&
      now - (channel.lastSent || 0) >= GAP_MS && sentToday(channel, now) < channel.daily) {
      const next = channel.queue.shift()
      channel.log.push({ phone: next.phone, name: next.name, state: 'unconfirmed', at: new Date(now).toISOString() })
      if (channel.log.length > LOG_LIMIT) channel.log.splice(0, channel.log.length - LOG_LIMIT)
      channel.lastSent = now
      order.job = { phone: next.phone, text: channel.message.split('{nome}').join(next.name) }
    }
    if (ready) order.watch = channel.log
      .filter(row => row.state === 'sent' && row.jid && now - Date.parse(row.at) < WATCH_DAYS * 86400_000)
      .slice(-30).map(row => ({ phone: row.phone, jid: row.jid }))
    orders.push(order)
  }
  return { channels: orders }
}
