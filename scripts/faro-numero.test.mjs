import assert from 'node:assert/strict'
import { test } from 'node:test'
import { blank, connectorSync, openHours, ownerAction, ownerView, phoneOf, DAILY_MAX } from '../lib/commercial/faro-number.mjs'

const monday10 = Date.parse('2026-12-07T13:00:00Z') // segunda, 10h em São Paulo
const min = 60_000
const ready = () => {
  const state = blank()
  ownerAction(state, { op: 'connect', company: 'c1', name: 'EME Spatial' }, monday10)
  connectorSync(state, { channels: { c1: { state: 'connected', number: '5554999990000' } } }, monday10)
  ownerAction(state, { op: 'campaign', company: 'c1', message: 'Olá, {nome}!', daily: 2, enabled: true }, monday10)
  return state
}
const leads = [{ name: 'Construtora A', contact: '(54) 99999-1111' }, { name: 'Construtora B', contact: 'contato@b.com.br' },
  { name: 'Construtora C', contact: '54 3232-2222' }, { name: 'Construtora A de novo', contact: '+55 54 99999-1111' }]

test('telefone: aceita celular e fixo com DDD, recusa e-mail', () => {
  assert.equal(phoneOf('(54) 99999-1111'), '5554999991111')
  assert.equal(phoneOf('Fone 54 3232-2222'), '555432322222')
  assert.equal(phoneOf('contato@b.com.br'), '')
})

test('só envia em horário comercial de São Paulo', () => {
  assert.equal(openHours(monday10), true)
  assert.equal(openHours(Date.parse('2026-12-07T10:30:00Z')), false) // 7h30
  assert.equal(openHours(Date.parse('2026-12-06T15:00:00Z')), false) // domingo
})

test('a fila não repete telefone nem aceita contato sem telefone', () => {
  const state = ready()
  assert.deepEqual(ownerAction(state, { op: 'queue', company: 'c1', leads }, monday10), { added: 2, noPhone: 1, repeated: 1 })
  assert.deepEqual(ownerAction(state, { op: 'queue', company: 'c1', leads }, monday10), { added: 0, noPhone: 1, repeated: 3 })
})

test('uma mensagem por minuto, com o nome no lugar, e nunca a mesma pessoa duas vezes', () => {
  const state = ready()
  ownerAction(state, { op: 'queue', company: 'c1', leads }, monday10)
  const report = { channels: { c1: { state: 'connected', number: '5554999990000' } } }
  const first = connectorSync(state, report, monday10).channels[0]
  assert.deepEqual(first.job, { phone: '5554999991111', text: 'Olá, Construtora A!' })
  assert.equal(first.session, 'faro-c1')
  assert.equal(connectorSync(state, report, monday10 + 20_000).channels[0].job, null)
  const second = connectorSync(state, { ...report, results: [{ company: 'c1', phone: '5554999991111', state: 'sent', jid: '5554999991111@s.whatsapp.net' }] }, monday10 + min).channels[0]
  assert.equal(second.job.phone, '555432322222')
  assert.deepEqual(second.watch, [{ phone: '5554999991111', jid: '5554999991111@s.whatsapp.net' }])
  assert.equal(ownerAction(state, { op: 'queue', company: 'c1', leads }, monday10).added, 0)
})

test('respeita o limite do dia e volta a enviar no dia seguinte', () => {
  const state = ready()
  ownerAction(state, { op: 'queue', company: 'c1', leads: [1, 2, 3].map(n => ({ name: 'L' + n, contact: '(54) 99999-000' + n })) }, monday10)
  const report = { channels: { c1: { state: 'connected' } } }
  assert.ok(connectorSync(state, report, monday10).channels[0].job)
  assert.ok(connectorSync(state, report, monday10 + min).channels[0].job)
  assert.equal(connectorSync(state, report, monday10 + 2 * min).channels[0].job, null)
  assert.equal(ownerView(state, 'c1', monday10 + 2 * min).sentToday, 2)
  assert.ok(connectorSync(state, report, monday10 + 24 * 60 * min).channels[0].job)
})

test('não envia com captação desligada, número desconectado ou fora de hora', () => {
  const report = { channels: { c1: { state: 'connected' } } }
  const queue = state => ownerAction(state, { op: 'queue', company: 'c1', leads }, monday10)
  let state = ready(); queue(state)
  ownerAction(state, { op: 'campaign', company: 'c1', message: 'Oi', daily: 5, enabled: false }, monday10)
  assert.equal(connectorSync(state, report, monday10).channels[0].job, null)
  state = ready(); queue(state)
  assert.equal(connectorSync(state, { channels: { c1: { state: 'pairing', qr: 'data:image/png;base64,AAAA' } } }, monday10).channels[0].job, null)
  assert.equal(ownerView(state, 'c1', monday10).qr, 'data:image/png;base64,AAAA')
  state = ready(); queue(state)
  assert.equal(connectorSync(state, report, Date.parse('2026-12-07T23:30:00Z')).channels[0].job, null)
  state = ready(); queue(state)
  ownerAction(state, { op: 'disconnect', company: 'c1' }, monday10)
  assert.equal(connectorSync(state, report, monday10).channels[0].job, null)
  assert.equal(ownerView(state, 'c1', monday10).enabled, false)
})

test('quem responde fica marcado e sai da vigia; falha antes do envio volta à fila', () => {
  const state = ready()
  ownerAction(state, { op: 'queue', company: 'c1', leads }, monday10)
  const report = { channels: { c1: { state: 'connected' } } }
  connectorSync(state, report, monday10)
  connectorSync(state, { ...report, results: [{ company: 'c1', phone: '5554999991111', state: 'retry' }] }, monday10 + 5000)
  assert.equal(ownerView(state, 'c1', monday10).queued, 2)
  const again = connectorSync(state, report, monday10 + min).channels[0]
  assert.equal(again.job.phone, '5554999991111')
  connectorSync(state, { ...report, results: [{ company: 'c1', phone: '5554999991111', state: 'sent', jid: '5554999991111@s.whatsapp.net' }] }, monday10 + min + 5000)
  const after = connectorSync(state, { ...report, replies: [{ company: 'c1', phone: '5554999991111' }] }, monday10 + min + 9000).channels[0]
  assert.deepEqual(after.watch, [])
  assert.equal(ownerView(state, 'c1', monday10).contacts.find(c => c.phone === '5554999991111').state, 'replied')
})

test('recusa limite fora da faixa, captação sem mensagem e empresa sem número', () => {
  const state = ready()
  assert.throws(() => ownerAction(state, { op: 'campaign', company: 'c1', message: 'Oi', daily: DAILY_MAX + 1, enabled: true }, monday10), /limite/)
  assert.throws(() => ownerAction(state, { op: 'campaign', company: 'c1', message: ' ', daily: 5, enabled: true }, monday10), /mensagem/)
  assert.throws(() => ownerAction(state, { op: 'queue', company: 'outra', leads }, monday10), /Conecte/)
  assert.throws(() => ownerAction(state, { op: 'connect', company: '../x' }, monday10), /inválida/)
})

test('sem conector rodando, a tela não mostra o número como conectado', () => {
  const state = ready()
  assert.equal(ownerView(state, 'c1', monday10 + 10_000).state, 'connected')
  const later = ownerView(state, 'c1', monday10 + 10 * min)
  assert.equal(later.online, false)
  assert.equal(later.state, 'idle')
})
