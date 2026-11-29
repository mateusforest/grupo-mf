const fs = require('node:fs')
const ts = require('typescript')
const assert = require('node:assert/strict')
const vm = require('node:vm')
function load(path, dependencies = {}) {
  const code = ts.transpileModule(fs.readFileSync(path, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText
  const exports = {}
  vm.runInNewContext(code, {
    exports,
    require: (name) => {
      if (name in dependencies) return dependencies[name]
      throw new Error(`Unexpected import: ${name}`)
    },
    Date,
    Buffer,
  })
  return exports
}
const config = load('lib/mf-control/integrations-config.ts')
const catalog = load('lib/company/catalog.ts', {
  '@/lib/mf-control/integrations-config': config,
})
assert.equal(catalog.COMPANY_AGENTS.length, 50)
assert.equal(new Set(catalog.COMPANY_AGENTS.map((a) => a.id)).size, 50)
assert.equal(catalog.DEPARTMENTS.length, 16)
assert.equal(catalog.COMPANY_AGENTS.filter((a) => !a.managerId).length, 1)
for (const a of catalog.COMPANY_AGENTS) {
  const seen = new Set([a.id])
  let id = a.managerId
  while (id) {
    assert(!seen.has(id), 'Reporting hierarchy must not contain cycles')
    seen.add(id)
    const manager = catalog.COMPANY_AGENTS.find((b) => b.id === id)
    assert(manager, 'Manager must exist')
    id = manager.managerId
  }
}
assert.equal(config.INTEGRATED_PROJECTS.length, 16)
assert.equal(new Set(config.INTEGRATED_PROJECTS.map((p) => p.slug)).size, 16)
const valid = {
  version: 1,
  source: 'Supabase',
  capturedAt: new Date().toISOString(),
  metrics: { leads: 0 },
}
assert(config.parseOperationalReport(valid), 'Measured zero must remain valid')
assert.equal(
  config.parseOperationalReport({ ...valid, metrics: { leads: -1 } }),
  null,
)
assert.equal(
  config.parseOperationalReport({ ...valid, metrics: { leads: '4' } }),
  null,
)
assert.equal(
  config.parseOperationalReport({ ...valid, metrics: { customerEmail: 1 } }),
  null,
)
assert.equal(config.parseOperationalReport({ ...valid, metrics: { constructor: 1 } }), null)
assert(config.parseOperationalReport({ ...valid, metrics: { recognizedRevenueCents: -100 } }), 'Revenue adjustments can be negative')
assert.equal(
  config.parseOperationalReport({ ...valid, metrics: { leads: null } }),
  null,
)
assert.equal(config.parseOperationalReport({ ...valid, metrics: {} }), null)
assert.equal(
  config.parseOperationalReport({
    ...valid,
    capturedAt: '2099-01-01T00:00:00Z',
  }),
  null,
)
assert.equal(
  config.parseOperationalReport({
    ...valid,
    capturedAt: '2000-01-01T00:00:00Z',
  }),
  null,
)
console.log(
  'Passed: 50 agents, 16 departments, acyclic hierarchy, exact project selection and aggregate validation.',
)

const goalModel = load('lib/meta-w.ts')
const central = load('lib/central/core.ts', { '../meta-w': goalModel })
const day = '2026-12-04'
const project = {
  id: 'produto', name: 'Produto de teste', offer: 'Demonstração', buyer: 'Equipe de compras',
  nextAction: 'Marcar conversa', evidence: 'Amostra de teste', readiness: 'sell',
}
const contact = {
  id: '04566650-7d1c-49f4-823b-a33613ce1f23', projectId: project.id, contact: 'Cliente de teste',
  stage: 'proposal', nextContact: day, nextAction: 'Apresentar amostra', notes: '',
}
const apply = (state, command) => central.applyCentralCommand(state, [project], command, day)
const asContact = state => central.centralState(state, [project], day).leads[0]
const original = { openingCents: 32000, targetCents: 250000, entries: [], opportunities: [] }
const saved = apply(original, { action: 'saveLead', lead: contact })
const transfer = { action: 'transfer', id: contact.id, previous: asContact(saved), cents: 8000, hours: 1, date: day }
const expected = apply(saved, transfer)
assert.equal(expected.entries.length, 0)
assert.equal(expected.opportunities.length, 1)
assert.equal(asContact(expected).goalStatus, 'proposal')
assert.equal(apply(expected, transfer), expected)
assert.throws(() => apply(expected, { ...transfer, cents: 7900 }), central.CentralConflict)
const paid = goalModel.applyGoalCommand(expected, { action: 'receive', id: contact.id }, day)
assert.equal(asContact(paid).goalStatus, 'received')
assert.equal(asContact(paid).stage, 'closed')
assert.equal(apply(paid, transfer), paid)
assert.equal(goalModel.summarize(paid, day).balance, 40000)
console.log('Passed: forecast transfers, competing amounts, receipts and completed follow-ups.')
