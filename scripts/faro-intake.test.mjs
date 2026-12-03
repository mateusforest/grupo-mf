import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cleanBatch, queueAdd, mergeQueue, BATCH_LIMIT } from '../lib/commercial/faro-intake.mjs'
import { blank, validState } from '../lib/commercial/faro-data.mjs'

let n = 0
const tools = () => ({ now: '2026-12-03T10:00:00.000Z', uid: () => 'id-' + (++n) })
const lead = (name, contact = '') => ({ name, contact, origin: 'Editor MF · Receita Federal', signal: 'Construção e incorporação · Vacaria' })

test('a batch needs a company and named leads, and drops repeats inside itself', () => {
  assert.equal(cleanBatch(null), null)
  assert.equal(cleanBatch({ company: ' ', leads: [lead('A')] }), null)
  assert.equal(cleanBatch({ company: 'EME Spatial', leads: [] }), null)
  assert.equal(cleanBatch({ company: 'EME Spatial', leads: [{ name: '  ' }] }), null)
  assert.equal(cleanBatch({ company: 'EME Spatial', leads: Array.from({ length: BATCH_LIMIT + 1 }, (_, i) => lead('L' + i)) }), null)
  const batch = cleanBatch({ company: '  EME   Spatial ', leads: [lead('Susin Incorporadora', '54 3231-0000'), lead('SUSIN incorporadora', '(54) 3231 0000'), { name: 'Possapp', contact: 7, extra: 'x' }] })
  assert.equal(batch.company, 'EME Spatial')
  assert.deepEqual(batch.leads.map(l => l.name), ['Susin Incorporadora', 'Possapp'])
  assert.deepEqual(Object.keys(batch.leads[1]), ['name', 'contact', 'origin', 'signal'])
  assert.equal(batch.leads[1].contact, '')
})

test('the queue does not take the same contact twice for the same company', () => {
  const first = queueAdd(null, cleanBatch({ company: 'EME Spatial', leads: [lead('Susin'), lead('Possapp')] }))
  assert.equal(first.added, 2)
  const again = queueAdd(first.queue, cleanBatch({ company: 'eme spatial', leads: [lead('Susin'), lead('Innovar')] }))
  assert.deepEqual([again.added, again.skipped, again.queue.items.length], [1, 1, 3])
  const other = queueAdd(again.queue, cleanBatch({ company: 'Atenda', leads: [lead('Susin')] }))
  assert.equal(other.added, 1)
})

test('opening Faro moves the queue into the right inbox and keeps the state valid', () => {
  const start = { companies: [{ id: 'c1', name: 'EME Spatial', plan: { name: 'Piloto 3D' }, deals: [
    { id: 'd1', name: 'Possapp', contact: '', origin: '', next: '', due: '', stage: 'signal', amount: 0, paid: 0, events: [] }] }] }
  const queue = queueAdd(queueAdd(null, cleanBatch({ company: 'EME Spatial', leads: [lead('Susin', 'a@b.com'), lead('Possapp')] })).queue,
    cleanBatch({ company: 'Atenda', leads: [lead('Supermercado Serrano')] })).queue
  const result = mergeQueue(start, queue, tools())
  assert.equal(result.added, 2)
  assert.deepEqual(result.left.items, [])
  assert.ok(validState(result.data))
  assert.equal(start.companies.length, 1, 'input is not changed')
  const [spatial, atenda] = result.data.companies
  assert.deepEqual(spatial.inbox.map(x => [x.name, x.status, x.dealId]), [['Susin', 'pending', '']])
  assert.match(spatial.inbox[0].consent, /sem conversa/i)
  assert.equal(atenda.name, 'Atenda')
  assert.equal(atenda.plan.channel, 'A definir')
  const second = mergeQueue(result.data, queue, tools())
  assert.equal(second.added, 0, 'absorbing the same queue again adds nothing')
})

test('what does not fit stays in the queue', () => {
  const full = { companies: [{ id: 'c1', name: 'Atenda', plan: {}, deals: [], inbox: Array.from({ length: 1000 }, (_, i) => (
    { id: 'i' + i, name: 'Empresa ' + i, contact: '', origin: '', signal: '', created: '', consent: '', status: 'pending', dealId: '' })) }] }
  const queue = queueAdd(null, cleanBatch({ company: 'Atenda', leads: [lead('Nova')] })).queue
  const result = mergeQueue(full, queue, tools())
  assert.equal(result.added, 0)
  assert.equal(result.left.items.length, 1)
  assert.ok(validState(mergeQueue(blank(), queue, tools()).data))
})
