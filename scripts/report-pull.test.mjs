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

test('every metric the product reports send is accepted', () => {
  const keys = {
    travelpro: ['companies', 'activeCompanies30d', 'activeAccounts30d', 'financeEntries'],
    atenda: ['accounts', 'newAccounts30d', 'companies', 'activeCompanies30d', 'records', 'leads', 'leads30d', 'aiOutputTokensMonth',
      'activeSubscriptions', 'mrrCents', 'paidInvoices', 'recognizedRevenueCents', 'recognizedRevenueMonthCents'],
    'eme-select': ['leads', 'leads30d', 'visits30d', 'pageViews30d', 'publishedPricedListings', 'publishedListingMinPriceCents',
      'publishedListingMaxPriceCents', 'financeEntries', 'recognizedRevenueCents', 'recognizedRevenueMonthCents', 'accounts', 'aiRuns', 'switchRequests'],
    'helpu-local': ['accounts', 'newAccounts30d', 'companies', 'publishedCompanies', 'records', 'leads', 'leads30d', 'pageViews30d',
      'whatsappClicks30d', 'activeSubscriptions', 'recognizedRevenueCents', 'recognizedRevenueMonthCents'],
    eme: ['accounts', 'activeAccounts30d', 'newAccounts30d', 'leads', 'leads30d', 'leadsWon', 'properties', 'publishedProperties', 'aiRuns',
      'aiRuns30d', 'activeSubscriptions', 'extraPackagesRevenueCents', 'extraPackagesRevenueMonthCents'],
    pingou: ['alertDevices', 'mercadoPagoLinks'],
    zupresa: ['paidInvoices', 'recognizedRevenueCents', 'recognizedRevenueMonthCents'],
  }
  for (const [product, list] of Object.entries(keys)) {
    const metrics = Object.fromEntries(list.map((key, i) => [key, i]))
    const parsed = parseOperationalReport({ version: 1, source: product, capturedAt: new Date().toISOString(), metrics })
    assert.ok(parsed, product)
    assert.deepEqual(parsed.metrics, metrics, product)
  }
})

