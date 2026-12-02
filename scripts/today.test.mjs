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
