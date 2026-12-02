import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FRONTS, FRONTS_CHECKED_AT, frontTotals } from '../lib/meta-w-fronts.ts'

test('each front appears once, with what is missing and a next step', () => {
  assert.equal(new Set(FRONTS.map(front => front.id)).size, FRONTS.length)
  for (const front of FRONTS) {
    assert.ok(front.name.trim() && front.missing.trim() && front.next.trim(), front.id)
    assert.ok(front.readiness === null || (Number.isInteger(front.readiness) && front.readiness >= 0 && front.readiness <= 100), front.id)
  }
})

test('a front only counts as live when it has a public https address', () => {
  for (const front of FRONTS) {
    if (front.state === 'live') assert.match(front.url ?? '', /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/[a-z0-9-]+)*\/?$/, front.id)
    else assert.equal(front.url, undefined, front.id)
  }
})

test('totals split every front between the owner and execution', () => {
  const totals = frontTotals(FRONTS)
  assert.equal(totals.total, FRONTS.length)
  assert.equal(totals.waitingOnOwner + totals.readyToRun, totals.total)
  assert.equal(totals.live, FRONTS.filter(front => front.state === 'live').length)
  assert.deepEqual(frontTotals([]), { total: 0, live: 0, waitingOnOwner: 0, readyToRun: 0 })
})

test('the check date is a real calendar day', () => {
  assert.match(FRONTS_CHECKED_AT, /^\d{4}-\d{2}-\d{2}$/)
  assert.equal(new Date(FRONTS_CHECKED_AT).toISOString().slice(0, 10), FRONTS_CHECKED_AT)
})
