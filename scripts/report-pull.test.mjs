import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pullOperationalReport, reportKeyName } from '../lib/mf-control/report-pull.ts'
import { parseOperationalReport } from '../lib/mf-control/integrations-config.ts'

const key = 'k'.repeat(48)
const url = 'https://www.usetravelpro.com/api/grupo-mf/relatorio'
const report = () => ({
  version: 1, source: 'TravelPro · API', capturedAt: new Date().toISOString(),
  metrics: { companies: 3, activeCompanies30d: 2, activeAccounts30d: 1, financeEntries: 2 },
})
const reply = (status, body) => async (target, init) => {
  assert.equal(target, url)
  assert.equal(init.headers.authorization, 'Bearer ' + key)
  assert.equal(init.redirect, 'error')
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })
}

test('the key of each product lives in its own variable', () => {
  assert.equal(reportKeyName('travelpro'), 'MF_REPORT_KEY_TRAVELPRO')
  assert.equal(reportKeyName('helpu-local'), 'MF_REPORT_KEY_HELPU_LOCAL')
})

test('without a key nothing is requested', async () => {
  const never = async () => { throw new Error('should not request') }
  assert.equal((await pullOperationalReport(url, undefined, parseOperationalReport, never)).status, 'unconfigured')
  assert.equal((await pullOperationalReport(url, 'short', parseOperationalReport, never)).status, 'unconfigured')
})

test('the TravelPro report passes the Grupo MF validation', async () => {
  const pulled = await pullOperationalReport(url, key, parseOperationalReport, reply(200, report()))
  assert.equal(pulled.status, 'collected')
  assert.deepEqual(pulled.report.metrics, report().metrics)
})

test('refusals, failures and malformed reports are never stored as data', async () => {
  assert.equal((await pullOperationalReport(url, key, parseOperationalReport, reply(401, {}))).status, 'unauthorized')
  assert.equal((await pullOperationalReport(url, key, parseOperationalReport, reply(503, {}))).status, 'unavailable')
  assert.equal((await pullOperationalReport(url, key, parseOperationalReport, async () => { throw new TypeError('fetch failed') })).status, 'unavailable')
  assert.equal((await pullOperationalReport(url, key, parseOperationalReport, reply(200, '<html>'))).report, null)
  const unknownMetric = { ...report(), metrics: { clientNames: 3 } }
  assert.equal((await pullOperationalReport(url, key, parseOperationalReport, reply(200, unknownMetric))).status, 'invalid')
  assert.equal((await pullOperationalReport(url, key, parseOperationalReport, reply(200, 'x'.repeat(12_001)))).status, 'invalid')
})
