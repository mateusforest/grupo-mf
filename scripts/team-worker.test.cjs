const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

function fixture() {
  const state = { id: 'session-id', projectId: 'fixture', project: { id: 'fixture', name: 'Projeto simulado', offer: 'Estudo-piloto', buyer: 'Compras', nextAction: 'Validar escopo' },
    goal: 'Preparar proposta', steps: ['anthropic', 'xai', 'openai'].map((provider, index) => ({ provider, index, attempts: 0, status: 'pending' })) }
  const initial = { projectId: state.projectId, runId: state.id, step: 0, retry: false, expectedAttempts: 0 }
  const messages = [], calls = []
  const flags = { failPublish: false, failModel: false }
  const database = {
    getTeamRun: async () => structuredClone(state),
    claimTeamStep: async (_owner, _project, _run, retry, index, attempts) => {
      const item = state.steps[index]
      const canClaim = (item.status === 'pending' || retry && item.status === 'failed') && item.attempts === attempts
      if (canClaim) { item.status = 'running'; item.attempts++ }
      return { run: structuredClone(state), token: canClaim ? String(index + 1) : null }
    },
    finishTeamStep: async (_owner, _project, _run, token, result) => {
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
  return { initial, state, calls, flags, messages, run: msg => exported.processTeamWork('owner', msg, null) }
}

test('Claude inicia, Grok recebe a entrega e Codex recebe as duas na ordem', async () => {
  const f = fixture()
  await f.run(f.initial)
  await f.run(f.messages.shift())
  await f.run(f.messages.shift())
  assert.deepEqual(f.calls.map(c => c.actor), ['claude', 'grok', 'codex'])
  assert.equal(f.messages.length, 0)
  f.calls.forEach((call, index) => {
    const context = JSON.parse(call.context)
    assert.deepEqual(context.projeto, f.state.project)
    assert.equal(context.objetivo, f.state.goal)
    assert.deepEqual(context.entregasAnteriores, f.calls.slice(0, index).map(c => ({ agente: c.actor, entrega: 'Entrega de ' + c.actor })))
  })
  assert.equal(f.state.steps[2].text, 'Entrega de codex')
})

test('a recuperação de uma publicação e mensagens concorrentes preservam o gasto por etapa', async () => {
  const f = fixture()
  f.flags.failPublish = true
  await assert.rejects(f.run(f.initial), /Fila indisponível/)
  f.flags.failPublish = false
  await f.run(f.initial)
  const next = f.messages.shift()
  await Promise.all([f.run(next), f.run(next)])
  assert.deepEqual(f.calls.map(c => c.actor), ['claude', 'grok'])
  assert.ok(f.messages.every(m => m.step === 2))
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
  await f.run(f.messages.shift())
  assert.deepEqual(f.calls.map(c => c.actor), ['claude', 'grok', 'grok', 'codex'])
})
