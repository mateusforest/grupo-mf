import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { applyGoalCommand, summarize, todayInSaoPaulo } from '../lib/meta-w.ts'

const opening = { openingCents: 40000, targetCents: 250000, opportunities: [], entries: [] }
const today = '2026-12-10'
const offer = { id: randomUUID(), label: 'Piloto', cents: 50000, date: today, stage: 'proposal', hours: 2, nextAction: 'Apresentar' }

test('a proposal becomes cash exactly once, including retries from another tab', () => {
  const draft = applyGoalCommand(opening, { action: 'opportunity', item: offer }, today)
  const agreed = { ...offer, stage: 'agreed' }
  const confirmed = applyGoalCommand(draft, { action: 'updateOpportunity', previous: offer, item: agreed }, today)
  assert.equal(summarize(confirmed, today).agreed, 90000)
  assert.equal(summarize(confirmed, today).balance, 40000)
  assert.throws(() => applyGoalCommand(confirmed, { action: 'receive', id: offer.id, previous: offer }, today))
  const command = { action: 'receive', id: offer.id, previous: agreed }
  const received = applyGoalCommand(confirmed, command, today)
  assert.equal(received.opportunities.length, 0)
  assert.equal(summarize(received, today).possible, 90000)
  assert.equal(summarize(received, today).balance, 90000)
  assert.equal(applyGoalCommand(received, command, today), received)
  const reversed = applyGoalCommand(received, { action: 'removeEntry', id: offer.id }, today)
  assert.equal(applyGoalCommand(reversed, { action: 'opportunity', item: offer }, today), reversed)
})

test('deadline and overdue forecasts use the São Paulo calendar', () => {
  assert.equal(todayInSaoPaulo(new Date('2026-12-26T02:59:59Z')), '2026-12-25')
  const state = { ...opening, opportunities: [offer, { ...offer, id: randomUUID(), date: '2026-12-26' }] }
  assert.equal(summarize(state, today).possible, 90000)
  assert.equal(summarize(state, '2026-12-11').possible, 40000)
  assert.equal(summarize(state, '2026-12-25').days, 1)
  assert.equal(summarize(state, '2026-12-26').days, 0)
})
