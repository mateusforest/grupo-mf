// Run on demand in the production build environment, where the private token is available.
if (process.env.MF_VERIFY_ATENDA_FINANCE !== '1') process.exit(0)

const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const { createElement } = require('react')
const { renderToStaticMarkup } = require('react-dom/server')

function loadSource(file) {
  const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  })
  const exports = {}
  // The standalone Node runner loads the same server code without Next's module marker.
  new Function('require', 'exports', outputText)(id => id === 'server-only' ? {} : require(id), exports)
  return exports
}

function readCell(html, id) {
  const cell = html.match(new RegExp('<dd id="' + id + '"[^>]*>([^<]*)</dd>'))
  assert.ok(cell, 'Campo ausente no cartão: ' + id)
  return cell[1]
}

function readCents(text) {
  const currency = text.match(/^R\$\s*([0-9.]+)(?:,([0-9]{1,2}))?$/u)
  assert.ok(currency, 'Valor renderizado fora do formato monetário BRL.')
  return Number(currency[1].replaceAll('.', '')) * 100 + Number((currency[2] ?? '').padEnd(2, '0'))
}

async function verify() {
  assert.ok(process.env.MF_ATENDA_FINANCE_TOKEN, 'Credencial do Atenda indisponível no ambiente de verificação.')
  const { readAtendaStripe } = loadSource('lib/mf-control/atenda-finance.ts')
  const { AtendaStripeCard } = loadSource('components/finance/atenda-stripe-card.tsx')

  const started = Date.now()
  const report = await readAtendaStripe()
  assert.ok(report, 'A API de produção do Atenda não respondeu com um relatório válido.')
  const captured = Date.parse(report.capturedAt)
  assert.ok(captured >= started - 5_000 && captured <= Date.now() + 5_000, 'O relatório não foi gerado nesta rodada.')

  const html = renderToStaticMarkup(createElement(AtendaStripeCard, { report }))
  assert.ok(readCents(readCell(html, 'stripe-paid-total')) === report.paidCents, 'Acumulado diverge da origem.')
  assert.ok(readCents(readCell(html, 'stripe-paid-month')) === report.monthCents, 'Valor do mês diverge da origem.')
  assert.ok(readCell(html, 'stripe-payment-count').replaceAll('.', '') === String(report.payments), 'Contagem diverge da origem.')
  const result = report.payments === 0 && report.paidCents === 0 && report.monthCents === 0
    ? ' R$ 0 acumulado, R$ 0 no mês e 0 pagamentos.' : ''
  console.log('ATENDA_FINANCE_OK ' + report.capturedAt + ' · Stripe de produção e cartão conferidos na mesma rodada.' + result)
}

verify().catch(error => {
  console.error('ATENDA_FINANCE_FAILED ' + error.message)
  process.exitCode = 1
})
