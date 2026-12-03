// Entrada de contatos no Faro vindos de fora (hoje, do Editor MF).
// O Editor envia um lote para uma fila. Quando o dono abre o Faro, a fila entra
// na caixa de interessados da empresa certa. Só funções puras, para poder testar.

export const QUEUE_LIMIT = 2000
export const BATCH_LIMIT = 200
const INBOX_LIMIT = 1000
const PLAN_KEYS = ['name', 'scope', 'audience', 'region', 'signals', 'sources', 'price', 'discount', 'payment', 'delivery', 'channel', 'handoff']
// Contatos de empresa colhidos em fonte pública: ninguém pediu para ser procurado.
const CONSENT = 'Contato público da empresa. Ainda sem conversa nem consentimento.'

const text = (value, max) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '')
const key = value => String(value || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '')
const sameLead = (a, b) => key(a.name) === key(b.name) && (!key(a.contact) || !key(b.contact) || key(a.contact) === key(b.contact))

/** Confere e limpa o lote recebido. Devolve null quando o lote não serve. */
export function cleanBatch(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null
  const company = text(input.company, 120)
  if (!company || !Array.isArray(input.leads) || input.leads.length < 1 || input.leads.length > BATCH_LIMIT) return null
  const leads = []
  for (const raw of input.leads) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
    const lead = { name: text(raw.name, 140), contact: text(raw.contact, 240), origin: text(raw.origin, 180), signal: text(raw.signal, 1200) }
    if (!lead.name) return null
    if (!leads.some(item => sameLead(item, lead))) leads.push(lead)
  }
  return { company, leads }
}

/** Junta o lote à fila, sem repetir o mesmo contato para a mesma empresa. */
export function queueAdd(queue, batch) {
  const items = Array.isArray(queue?.items) ? queue.items : []
  const fresh = batch.leads
    .filter(lead => !items.some(item => key(item.company) === key(batch.company) && sameLead(item, lead)))
    .map(lead => ({ company: batch.company, ...lead }))
  const room = Math.max(0, QUEUE_LIMIT - items.length)
  const accepted = fresh.slice(0, room)
  return { queue: { items: [...items, ...accepted] }, added: accepted.length, skipped: batch.leads.length - accepted.length }
}

/** Passa a fila para a caixa de interessados. Cria a empresa quando ela ainda não existe. */
export function mergeQueue(data, queue, { now, uid }) {
  const items = Array.isArray(queue?.items) ? queue.items : []
  const next = structuredClone(data)
  const left = []
  let added = 0
  for (const item of items) {
    let company = next.companies.find(c => key(c.name) === key(item.company))
    if (!company) {
      if (next.companies.length >= 100) { left.push(item); continue }
      company = { id: uid(), name: item.company, plan: Object.fromEntries(PLAN_KEYS.map(k => [k, k === 'channel' ? 'A definir' : ''])), deals: [], inbox: [] }
      next.companies.push(company)
    }
    company.inbox ??= []
    if (company.inbox.length >= INBOX_LIMIT) { left.push(item); continue }
    if (company.inbox.some(x => sameLead(x, item)) || company.deals.some(d => sameLead(d, item))) continue
    company.inbox.push({ id: uid(), name: item.name, contact: item.contact, origin: item.origin, signal: item.signal,
      created: now, consent: CONSENT, status: 'pending', dealId: '' })
    added++
  }
  // O que não coube fica na fila, em vez de sumir.
  return { data: next, added, left: { items: left } }
}
