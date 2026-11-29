const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

function fixture(accountId) {
  const state = { protocol: 'api', id: 'session-id', projectId: 'fixture', project: { id: 'fixture', name: 'Projeto simulado', offer: 'Estudo-piloto', buyer: 'Compras', nextAction: 'Validar escopo' },
    goal: 'Preparar proposta', steps: ['anthropic', 'openai'].map((provider, index) => ({ provider, index, attempts: 0, status: 'pending' })) }
  const initial = { ...(accountId ? { accountId } : {}), projectId: state.projectId, runId: state.id, step: 0, retry: false, expectedAttempts: 0 }
  const messages = [], calls = []
  const flags = { failPublish: false, failModel: false, claims: 0, saves: 0 }
  const database = {
    getTeamRun: async () => structuredClone(state),
    claimTeamStep: async (_owner, _project, _run, retry, index, attempts) => {
      flags.claims++
      const item = state.steps[index]
      const canClaim = (item.status === 'pending' || retry && item.status === 'failed') && item.attempts === attempts
      if (canClaim) { item.status = 'running'; item.attempts++ }
      return { run: structuredClone(state), token: canClaim ? String(index + 1) : null }
    },
    finishTeamStep: async (_owner, _project, _run, token, result) => {
      flags.saves++
      const item = state.steps[Number(token) - 1]
      Object.assign(item, result.ok ? { status: 'completed', text: result.text, model: result.model } : { status: 'failed', error: result.error })
      return structuredClone(state)
    },
  }
  const deps = {
    'server-only': {},
    './providers': { ProviderError: class extends Error {} },
    './team-store': database,
    './team-queue': { enqueueTeamStep: async work => {
      if (flags.failPublish) throw Error('Fila indisponível')
      assert.deepEqual(Object.keys(work).sort(), Object.keys(initial).sort())
      messages.push(work)
    } },
    './team-runtime': { runTeamStep: async args => {
      assert.equal(args.gateway, null)
      calls.push(args)
      if (flags.failModel) throw Error('detalhe interno confidencial')
      return { text: 'Entrega de ' + args.actor, model: args.actor + '-modelo' }
    } },
  }
  const source = fs.readFileSync(path.resolve(__dirname, '../lib/central/team-worker.ts'), 'utf8')
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
  const exported = {}
  new Function('require', 'exports', outputText)(id => {
    assert.ok(Object.hasOwn(deps, id), 'Dependência inesperada: ' + id)
    return deps[id]
  }, exported)
  return { initial, state, calls, flags, messages, run: msg => exported.processTeamWork(msg.accountId ?? 'owner', msg) }
}

test('Claude começa e o Codex consolida a primeira entrega via API direta', async () => {
  const f = fixture()
  await f.run(f.initial)
  await f.run(f.messages.shift())
  assert.deepEqual(f.calls.map(c => c.actor), ['claude', 'codex'])
  assert.equal(f.messages.length, 0)
  f.calls.forEach((call, index) => {
    const context = JSON.parse(call.context)
    assert.deepEqual(context.projeto, f.state.project)
    assert.equal(context.objetivo, f.state.goal)
    assert.deepEqual(context.entregasAnteriores, f.calls.slice(0, index).map(c => ({ agente: c.actor, entrega: 'Entrega de ' + c.actor })))
  })
  assert.equal(f.state.steps[1].text, 'Entrega de codex')
})

test('a recuperação de uma publicação e mensagens concorrentes preservam o gasto por etapa', async () => {
  const f = fixture()
  f.flags.failPublish = true
  await assert.rejects(f.run(f.initial), /Fila indisponível/)
  f.flags.failPublish = false
  await f.run(f.initial)
  const next = f.messages.shift()
  await Promise.all([f.run(next), f.run(next)])
  assert.deepEqual(f.calls.map(c => c.actor), ['claude', 'codex'])
  assert.equal(f.messages.length, 0)
})

test('a falha guarda um erro seguro e aguarda retomada da tentativa correta', async () => {
  const f = fixture()
  await f.run(f.initial)
  const second = f.messages.shift()
  f.flags.failModel = true
  await f.run(second)
  assert.equal(f.state.steps[1].status, 'failed')
  assert.doesNotMatch(f.state.steps[1].error, /confidencial/)
  assert.equal(f.messages.length, 0)
  await f.run(second)
  await f.run({ ...second, retry: true })
  assert.equal(f.calls.length, 2)
  f.flags.failModel = false
  await f.run({ ...second, retry: true, expectedAttempts: 1 })
  assert.deepEqual(f.calls.map(c => c.actor), ['claude', 'codex', 'codex'])
  assert.equal(f.messages.length, 0)
})

test('mensagens antigas não reservam etapas, chamam modelos ou reenfileiram a rodada', async () => {
  for (const protocol of [undefined, 'legacy']) {
    const f = fixture()
    f.state.protocol = protocol
    f.state.steps.splice(1, 0, {provider: 'xai', index: 1, status: 'failed', attempts: 1})
    f.state.steps[0].status = 'completed'
    f.state.steps[2].index = 2
    for (const step of [0, 1, 2]) await f.run({...f.initial, step, retry:true, expectedAttempts:1})
    assert.equal(f.flags.claims,0)
    assert.equal(f.flags.saves,0)
    assert.equal(f.calls.length,0)
    assert.equal(f.messages.length,0)
  }
})

test('o contexto da mesa usa a ficha e as regras sem expor lançamentos ou contatos', async () => {
  const f = fixture()
  f.state.project.kind = 'trading'
  f.state.project.desk = {stage:'demo',rules:'Regulamento fictício de avaliação',nextReview:'2026-12-02'}
  f.state.tradeEntries = [{label:'Repasse privado',cents:8461}]
  f.state.leads = [{contact:'Nome reservado'}]
  await f.run(f.initial)
  await f.run(f.messages.shift())
  for (const call of f.calls) {
    assert.equal(JSON.parse(call.context).projeto.desk.rules,f.state.project.desk.rules)
    assert.doesNotMatch(call.context,/Repasse privado|8461|Nome reservado|tradeEntries|leads/)
    assert.match(call.instruction,/regras/)
    assert.equal(call.gateway,null)
  }
})

test('a segunda etapa mantém a conta que iniciou a rodada', async () => {
  const f = fixture('member')
  await f.run(f.initial)
  assert.equal(f.messages[0].accountId, 'member')
  await f.run(f.messages.shift())
  assert.deepEqual(f.calls.map(call => call.ownerId), ['member', 'member'])
})
