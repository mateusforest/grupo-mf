const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const source = fs.readFileSync(path.join(__dirname, '../lib/mf-control/finance.ts'), 'utf8')
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText

function dashboard(snapshots) {
  const products = ['a', 'b', 'c'].map(id => ({ id, slug: id, name: id, status: 'active' }))
  const query = {
    from(table) {
      return {
        select: () => ({
          order: () => table === 'mf_products' ? Promise.resolve({ data: products }) : { limit: async () => ({ data: snapshots }) },
        }),
      }
    },
  }
  const modules = {
    'server-only': {},
    '@/lib/central/portfolio': { dashboardCatalog: rows => rows },
    '@/lib/supabase/admin': { createSupabaseAdminClient: () => query },
    '@/lib/supabase/config': { isSupabaseConfigured: () => true },
  }
  const exports = {}
  new Function('require', 'exports', compiled)(id => modules[id], exports)
  return exports.getFinanceDashboardData()
}

function snapshot(product, captured_at, fields = {}) {
  return {
    product_id: product, captured_at, total_revenue: null,
    estimated_profit: null, mrr: null, arr: null, active_customers: null, ai_cost: null, ...fields,
  }
}

test('Financeiro usa uma coleta por produto e mês em Brasília', async () => {
  const data = await dashboard([
    snapshot('a', '2026-12-02T03:00:00Z', { total_revenue: 160 }),
    snapshot('unknown', '2026-12-01T04:00:00Z', { total_revenue: 900 }),
    snapshot('a', '2026-12-01T02:50:00Z', { total_revenue: 120 }),
    snapshot('b', '2026-11-29T12:00:00Z', { total_revenue: 50 }),
    snapshot('a', '2026-11-28T12:00:00Z', { total_revenue: 110 }),
  ])
  assert.deepEqual(data.monthlyRevenue.map(point => point.revenue), [170, 160])
  assert.equal(data.totalRevenue, 210)
})

test('Financeiro preserva zero informado e calcula índices sobre os mesmos produtos', async () => {
  const date = '2026-11-30T03:00:00Z'
  const data = await dashboard([
    snapshot('a', date, { total_revenue: 100, estimated_profit: 20, mrr: 10, active_customers: 2, ai_cost: 0 }),
    snapshot('b', date, { total_revenue: 300, mrr: 50 }),
    snapshot('c', date, { active_customers: 30 }),
  ])
  assert.equal(data.margin, 20)
  assert.equal(data.arpu, 5)
  assert.equal(data.totalAiCost, 0)
  assert.equal(data.totalArr, null)
  assert.equal(data.netRevenue, null)
  const empty = await dashboard([snapshot('a', date)])
  assert.equal(empty.totalRevenue, null)
  assert.deepEqual(empty.monthlyRevenue, [])
})
