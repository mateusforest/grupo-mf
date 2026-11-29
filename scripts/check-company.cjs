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
const slugs = new Set(config.INTEGRATED_PROJECTS.map(p => p.slug))
assert.equal(slugs.size, config.INTEGRATED_PROJECTS.length)
for (const slug of ['atenda','eme-select','eme-spatial','editormf','central-de-trading']) assert(slugs.has(slug))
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

const desk = { ...project, id: 'mesa-exemplo', kind: 'trading' }
const privateDesk = { ...desk, id: 'privado-d4eb0a3d-efaf-4176-91a4-840ba5a7cf75', evidence: '' }
const operate = (state, command) => central.applyCentralCommand(state, [desk], command, day)
const addDesk = { action: 'addProject', project: privateDesk }
const added = operate(original, addDesk)
assert.equal(operate(added, addDesk), added)
assert.equal(central.centralState(added, [desk], day).projects[1].evidence, 'Cadastro do titular.')
const profile = { stage: 'demo', rules: 'Conferir o contrato.', nextReview: day }
const saveDesk = { action: 'saveDesk', projectId: privateDesk.id,
  previous: { stage: 'research', rules: '', nextReview: '' }, changes: profile }
const configured = operate(added, saveDesk)
assert.equal(operate(configured, saveDesk), configured)
assert.throws(() => operate(configured, { ...saveDesk, changes: { ...profile, stage: 'closed' } }), central.CentralConflict)
assert.equal(goalModel.summarize(configured, day).balance, original.openingCents)
const movement = { action: 'tradeEntry', projectId: privateDesk.id, id: '140863f9-3e57-49a2-be1d-a0bcf36a407a',
  kind: 'fee', amountCents: 2400, date: day, description: 'Taxa efetivamente paga' }
const debited = operate(configured, movement)
assert.equal(operate(debited, movement), debited)
assert.throws(() => operate(debited, { ...movement, amountCents: 2500 }), central.CentralConflict)
const payout = { ...movement, id: '153cf0d2-9adc-42e1-8d31-982e55b65558', kind: 'payout', amountCents: 7600, description: 'Repasse confirmado' }
assert.throws(() => operate(debited, { ...payout, date: '2026-12-06' }), /data efetiva/)
const credited = operate(debited, payout)
const deskView = central.centralState(credited, [desk], day)
assert.equal(deskView.tradeDesks[privateDesk.id].rules, profile.rules)
assert.deepEqual(Array.from(deskView.tradeEntries, entry => entry.cents), [-2400, 7600])
assert.equal(deskView.goal.balanceCents, original.openingCents - 2400 + 7600)
const removed = goalModel.applyGoalCommand(credited, { action: 'removeEntry', id: payout.id }, day)
assert.equal(central.centralState(removed, [desk], day).tradeEntries.length, 1)
assert.throws(() => operate(removed, payout), central.CentralConflict)
console.log('Passed: private project registration, trading desk updates, signed cash entries and duplicate protection.')

const launched = apply(stateForOperation(), {action: 'startOperation', projectId: project.id})
function stateForOperation() {
  return { openingCents: 1500000, targetCents: 65000000, entries: [], opportunities: [] }
}
assert.equal(apply(launched, {action: 'startOperation', projectId: project.id}), launched)
const reviewed = apply(launched, {action: 'operationStep', projectId: project.id, step: 1, done: true})
assert.deepEqual(Array.from(reviewed.operations[project.id].done), [1])
assert.deepEqual(reviewed.entries, [])
