import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  accountLabel, configuredAccounts, monthStart, readMercadoPago, readPaymentAccounts, readStripe,
} from '../lib/mf-control/payment-accounts.ts'

const rk = 'rk_live_' + 'a'.repeat(24)
const now = new Date('2026-12-04T05:00:00Z')
const reply = routes => async (url, init) => {
  assert.equal(init.redirect, 'error')
  for (const [part, status, body] of routes) {
    if (String(url).includes(part)) return new Response(JSON.stringify(body), { status })
  }
  throw new Error('rota inesperada: ' + url)
}

test('acha as contas pelas variáveis e dá nome a cada uma', () => {
  const found = configuredAccounts({
    MF_STRIPE_KEY_EME_SELECT: rk, MF_STRIPE_KEY_ATENDA: ' ', MF_MP_TOKEN_PINGOU: 'APP_USR-x', OUTRA: 'x',
    'MF_STRIPE_KEY_bad-name': rk,
  })
  assert.deepEqual(found.map(a => [a.id, a.label]), [['stripe-eme-select', 'EME Select'], ['mercadopago-pingou', 'Pingou']])
  assert.equal(accountLabel('GRUPO_MF'), 'Grupo MF')
})

test('o mês começa à meia-noite de São Paulo', () => {
  assert.equal(monthStart(new Date('2026-12-01T02:00:00Z')).toISOString(), '2026-11-01T03:00:00.000Z')
  assert.equal(monthStart(now).toISOString(), '2026-12-01T03:00:00.000Z')
})

test('Stripe: recusa chave completa sem consultar nada', async () => {
  const result = await readStripe({ id: 's', label: 'S', key: 'sk_live_' + 'a'.repeat(24) }, () => assert.fail('consultou'), now)
  assert.equal(result.status, 'refused')
})

test('Stripe: soma o mês sem estornos e sem cobranças que falharam', async () => {
  const result = await readStripe({ id: 's', label: 'S', key: rk }, reply([
    ['/v1/balance', 200, { available: [{ amount: 5000, currency: 'brl' }], pending: [{ amount: 1200, currency: 'brl' }] }],
    ['/v1/charges', 200, { has_more: false, data: [
      { id: 'a', status: 'succeeded', amount: 10000, amount_refunded: 2500, currency: 'brl' },
      { id: 'b', status: 'failed', amount: 9900, currency: 'brl' },
      { id: 'c', status: 'succeeded', amount: 2000, amount_refunded: 0, currency: 'usd' },
    ] }],
  ]), now)
  assert.equal(result.status, 'ok')
  assert.deepEqual(result.monthGross, { BRL: 7500, USD: 2000 })
  assert.equal(result.monthCount, 2)
  assert.deepEqual(result.available, { BRL: 5000 })
  assert.deepEqual(result.pending, { BRL: 1200 })
})

test('Stripe: chave recusada e conta fora do ar não quebram a tela', async () => {
  assert.equal((await readStripe({ id: 's', label: 'S', key: rk }, reply([['/v1/balance', 401, {}]]), now)).status, 'unauthorized')
  assert.equal((await readStripe({ id: 's', label: 'S', key: rk }, reply([['/v1/balance', 500, {}]]), now)).status, 'unavailable')
})

test('Mercado Pago: soma aprovados em centavos, bruto e líquido', async () => {
  const result = await readMercadoPago({ id: 'm', label: 'M', key: 'APP_USR-x' }, reply([
    ['/v1/payments/search', 200, { paging: { total: 2 }, results: [
      { status: 'approved', transaction_amount: 29.9, currency_id: 'BRL', transaction_details: { net_received_amount: 28.41 } },
      { status: 'approved', transaction_amount: 149, transaction_amount_refunded: 149, currency_id: 'BRL', transaction_details: { net_received_amount: 0 } },
    ] }],
  ]), now)
  assert.deepEqual(result.monthGross, { BRL: 2990 })
  assert.deepEqual(result.monthNet, { BRL: 2841 })
  assert.equal(result.monthCount, 2)
})

test('lista as contas do Sicredi mesmo sem nenhuma chave', async () => {
  const all = await readPaymentAccounts({}, () => assert.fail('consultou'), now)
  assert.deepEqual(all.map(a => [a.provider, a.status]), [['bank', 'manual'], ['bank', 'manual']])
})
