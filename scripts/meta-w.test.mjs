import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { applyGoalCommand, summarize, todayInSaoPaulo, withDownPaymentOptions } from '../lib/meta-w.ts'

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

test('a full-price snapshot keeps its ledger when the first configured down payment becomes the goal', () => {
  const legacy = {
    ...opening,
    entries: [
      { id: randomUUID(), label: 'Recebimento', cents: 9000, date: today },
      { id: randomUUID(), label: 'Despesa', cents: -3000, date: today },
    ],
    opportunities: [offer],
    retiredIds: [randomUUID()],
  }
  const options = [88000, 64000]
  const state = withDownPaymentOptions(legacy, options)
  assert.equal(state.targetCents, options[0])
  assert.equal(state.vehiclePriceCents, legacy.targetCents)
  assert.deepEqual(state.downPaymentOptionsCents, options)
  assert.equal(state.entries, legacy.entries)
  assert.equal(state.opportunities, legacy.opportunities)
  assert.equal(state.retiredIds, legacy.retiredIds)
  assert.equal(state.openingCents, legacy.openingCents)
  assert.deepEqual(summarize(state, today), {
    balance: 46000, gap: 42000, days: 16, agreed: 46000, possible: 96000,
    daily: 2625, progress: 46000 / 88000 * 100, financingCents: 162000,
  })
  assert.equal(withDownPaymentOptions(state, options), state)
  options.reverse()
  assert.deepEqual(state.downPaymentOptionsCents, [88000, 64000])
})

test('switching down payments updates the gap and financing and survives a reload', () => {
  const options = [88000, 64000]
  const state = withDownPaymentOptions(opening, options)
  const command = { action: 'setDownPayment', cents: 64000, previousCents: 88000 }
  const selected = applyGoalCommand(state, command, today)
  assert.equal(selected.targetCents, 64000)
  assert.equal(selected.vehiclePriceCents, opening.targetCents)
  assert.equal(applyGoalCommand(selected, command, today), selected)
  const reloaded = withDownPaymentOptions(JSON.parse(JSON.stringify(selected)), options)
  assert.equal(reloaded.targetCents, selected.targetCents)
  const after = summarize(reloaded, today)
  assert.equal(after.balance, opening.openingCents)
  assert.equal(after.gap, 24000)
  assert.equal(after.daily, 1500)
  assert.equal(after.progress, 62.5)
  assert.equal(after.financingCents, 186000)
  const reordered = withDownPaymentOptions(reloaded, [72000, 64000])
  assert.equal(reordered.targetCents, 64000)
  assert.deepEqual(reordered.downPaymentOptionsCents, [72000, 64000])
  assert.equal(withDownPaymentOptions(reloaded, [72000, 88000]).targetCents, 72000)
  const reset = applyGoalCommand(reloaded, { action: 'setDownPayment', cents: 88000, previousCents: 64000 }, today)
  assert.equal(reset.targetCents, state.targetCents)
  assert.equal(reset.openingCents, opening.openingCents)
  assert.throws(() => applyGoalCommand(reloaded, { action: 'setDownPayment', cents: 88000, previousCents: 88000 }, today))
})

test('the server defines the allowed down payments in whole cents below the vehicle price', () => {
  for (const options of [[], [0], [-1], [1.5], [NaN], [Infinity], ['88000'], [123, 123],
    [opening.targetCents], [opening.targetCents + 1], [Number.MAX_SAFE_INTEGER + 1]]) {
    assert.throws(() => withDownPaymentOptions(opening, options))
  }
  const state = withDownPaymentOptions(opening, [88000, 64000])
  for (const cents of [0, -1, 1.5, NaN, '88000', null, 20000, state.vehiclePriceCents]) {
    assert.throws(() => applyGoalCommand(state, { action: 'setDownPayment', cents }, today))
  }
  assert.throws(() => applyGoalCommand(opening, { action: 'setDownPayment', cents: 88000 }, today))
})
