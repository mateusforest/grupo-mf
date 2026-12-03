import assert from 'node:assert/strict'
import { test } from 'node:test'
import { todayActions, todayIssues, waitingOnOwner } from '../lib/today.ts'
import { FRONTS } from '../lib/meta-w-fronts.ts'

const row = (slug, extra = {}) => ({
  slug, name: slug, next: 'Ligar para ' + slug, due: 0, contacts: 0, inPortfolio: true, label: 'API respondeu', ...extra,
})

test('actions put overdue follow-ups first, then open contacts, then study priority', () => {
  const rows = [row('pingou'), row('atenda', { contacts: 3 }), row('eme-select'), row('helpu-local', { due: 2 }), row('faro', { inPortfolio: false, due: 9 })]
  assert.deepEqual(todayActions(rows).map(a => a.slug), ['helpu-local', 'atenda', 'eme-select', 'pingou'])
})

test('a saved action on the project sheet replaces the default next step', () => {
  const [action] = todayActions([row('atenda', { savedAction: '  Demonstrar para o Serrano  ' })])
  assert.equal(action.action, 'Demonstrar para o Serrano')
  assert.equal(todayActions([row('atenda', { savedAction: '' })])[0].action, 'Ligar para atenda')
})

test('issues list severe open alerts and connections that did not answer', () => {
  const rows = [row('pingou', { label: 'Verificação antiga' }), row('atenda'), row('eme-select', { label: 'Verificar conexão' }), row('ventra-mini', { label: 'Material de simulação' })]
  const alerts = [
    { title: 'Queda no checkout', product: 'EME', severity: 'critical', status: 'open' },
    { title: 'Resolvido', product: 'EME', severity: 'critical', status: 'resolved' },
    { title: 'Aviso leve', product: null, severity: 'low', status: 'open' },
  ]
  assert.deepEqual(todayIssues(rows, alerts).map(i => i.title + ': ' + i.detail),
    ['EME: Queda no checkout', 'eme-select: Verificar conexão', 'pingou: Verificação antiga'])
  assert.deepEqual(todayIssues([row('atenda')], []), [])
})

test('waiting on owner follows the study order and only lists owner decisions', () => {
  const list = waitingOnOwner(FRONTS, 50)
  assert.ok(list.length > 0 && list.every(front => front.waitsOnOwner))
  assert.equal(list.length, FRONTS.filter(front => front.waitsOnOwner).length)
  assert.equal(list[0].id, 'eme-select')
  assert.equal(waitingOnOwner(FRONTS).length, 5)
})

test('numbers add only what each product reported and leave gaps blank', async () => {
  const { todayNumbers, daysUntil } = await import('../lib/today.ts')
  const numbers = todayNumbers([
    { slug: 'pingou', name: 'Pingou', metrics: { alertDevices: 3 }, capturedAt: '2026-12-02T12:00:00.000Z' },
    { slug: 'eme', name: 'EME', metrics: { mrrCents: 47600, activeSubscriptions: 4 }, capturedAt: '2026-12-02T11:00:00.000Z' },
    { slug: 'eme-select', name: 'EME Select', metrics: { recognizedRevenueMonthCents: 0, leads30d: 12 }, capturedAt: '2026-12-02T12:30:00.000Z' },
    { slug: 'spatial-pomar', name: 'Pomar', metrics: null, capturedAt: null },
  ])
  assert.deepEqual(numbers.lines.map(line => line.slug), ['eme-select', 'eme', 'pingou', 'spatial-pomar'])
  assert.equal(numbers.mrrCents, 47600)
  assert.equal(numbers.subscriptions, 4)
  assert.equal(numbers.leads30d, 12)
  assert.equal(numbers.monthRevenueCents, 0)
  assert.equal(numbers.reporting, 3)
  assert.equal(numbers.oldestReportAt, '2026-12-02T11:00:00.000Z')
  assert.equal(numbers.lines[2].mrrCents, null)
  assert.equal(numbers.lines[3].reported, false)
  assert.equal(daysUntil('2026-12-02', '2026-12-25'), 23)
  assert.equal(daysUntil('2026-12-30', '2026-12-25'), 0)
})

test('a product never linked to the panel is not listed as broken', () => {
  assert.deepEqual(todayIssues([row('spatial-pomar', { label: 'Sem verificação' })], []), [])
})
