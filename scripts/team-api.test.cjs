const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const { test } = require('node:test')
const ts = require('typescript')

const endpoint = 'https://central.test/api/central/equipe'
const ownerId = randomUUID()
const project = { id: 'projeto-teste', name: 'Projeto sintético', offer: 'Demonstração', buyer: 'Agência', nextAction: 'Revisar', evidence: 'Exemplo', readiness: 'sell' }
const trading = { ...project, id: 'mesa-teste', name: 'Mesa de teste', kind: 'trading' }
const desk = { stage: 'demo', rules: 'Conferir regulamento simulado.', nextReview: '2026-12-02' }
const goal = 'Revisar a oferta fixture'
const secret = 'fixture-pessoal-que-nao-pode-entrar-na-fila'
const marker = 'Contato fictício de outro projeto'
class StoreError extends Error {
  constructor(status, message) { super(message); this.status = status }
}

function load(relative, mocks) {
  const file = path.join(__dirname, '..', relative)
  const source = fs.readFileSync(file, 'utf8')
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  const output = {}
  new Function('require', 'exports', js)(id => {
    if (Object.hasOwn(mocks, id)) return mocks[id]
    throw new Error('Dependência inesperada na rota: ' + id)
  }, output)
  return output
}

function post(body, origin = 'https://central.test') {
  return new Request(endpoint, { method: 'POST', headers: { origin, 'content-type': 'application/json', authorization: secret },
    body: typeof body === 'string' ? body : JSON.stringify(body) })
}

function get(projectId = project.id) { return new Request(endpoint + '?projectId=' + encodeURIComponent(projectId)) }
async function inspect(reply, status) {
  assert.equal(reply.status, status)
  assert.match(reply.headers.get('Cache-Control'), /private/)
  assert.equal(reply.headers.get('Vary'), 'Cookie')
  assert.match(reply.headers.get('Cache-Control'), /no-store/)
  const body = await reply.json()
  assert.ok(!JSON.stringify(body).includes(secret))
  assert.ok(!JSON.stringify(body).includes(marker))
  return body
}
function start(runId = randomUUID()) { return { action: 'start', projectId: project.id, goal, runId, approveUsage: true } }
function draft(id, status = 'pending') {
  const now = '2026-11-29T13:00:00.000Z'
  const steps = ['anthropic','openai'].map((provider, index) => ({ index, provider, attempts: 0, status: 'pending' }))
  return { protocol: 'api', id, projectId: project.id, project, goal, steps, status, createdAt: now, updatedAt: now }
}

function fixture() {
  const env = { user: { id: ownerId }, queueDown: false, unavailable: null, runs: new Map(), sent: [], creates: [], operations: [], reads: 0 }
  const queue = load('lib/central/team-queue.ts', { 'server-only': {}, '@vercel/queue': {
    send: async (topic, work, options) => {
      if (env.queueDown) throw new Error('Fila de teste indisponível')
      env.sent.push({topic, work, options})
    },
  } })
  const route = load('app/api/central/equipe/route.ts', {
    '@/lib/auth/session': { getAuthenticatedUser: async () => env.user },
    '@/lib/auth/internal': { isSameOrigin: request => request.headers.get('origin') === new URL(request.url).origin },
    '@/lib/company/owner': { canUseCommercialCenter: id => id === ownerId, canUseTeamApi: id => id === ownerId, isCompanyOwnerId: id => id === ownerId },
    '@/lib/central/providers': { ProviderError: class extends Error {} },
    '@/lib/central/server': { updateCentral: async (id, command) => { assert.equal(id, ownerId); env.operations.push(command) }, readCentral: async id => {
      assert.equal(id, ownerId)
      return {projects: [project, trading], leads: [{notes: marker}], tradeDesks: {[trading.id]: desk},
        tradeEntries: [{label: 'Lançamento privado da mesa', cents: 9173}]}
    } },
    '@/lib/central/team-queue': queue,
    '@/lib/central/team-runtime': { teamAvailability: async (id, gateway) => {
      assert.equal(id, ownerId); assert.equal(gateway, null)
      return ['claude', 'codex'].map(actor => ({actor, configured: actor !== env.unavailable, model: 'modelo-' + actor,
        route: 'rota de teste', reason: actor === env.unavailable ? 'Agente indisponível.' : '', apiKey: secret }))
    } },
    '@/lib/central/team-store': {
      TeamStoreError: StoreError,
      listTeamRuns: async (id, projectId, offset) => {
        assert.equal(id, ownerId); env.reads++
        return [...env.runs.values()].filter(run => run.projectId === projectId).slice(offset)
      },
      getTeamRun: async (id, projectId, runId) => {
        assert.equal(id, ownerId); env.reads++
        if (typeof projectId !== 'string' || !/^[a-z0-9-]+$/.test(projectId) || typeof runId !== 'string' || !/^[a-f0-9-]{36}$/.test(runId)) throw new StoreError(400, 'Identificador inválido.')
        const run = env.runs.get(runId)
        return run?.projectId === projectId ? run : null
      },
      createTeamRun: async (id, p, objective, runId) => {
        assert.equal(id, ownerId); assert.deepEqual(p, p.id === trading.id ? {...trading, desk} : project)
        env.creates.push({id, projectId: p.id, objective, runId})
        const run = {...draft(runId), projectId: p.id, project: p, goal: objective, updatedAt: new Date().toISOString()}
        env.runs.set(runId, run)
        return run
      },
    },
  })
  return {env, route}
}

test('private GET and POST authenticate before reading a session or queueing work', async () => {
  const {env, route} = fixture()
  for (const [user, status] of [[null,401],[{id:randomUUID()},403]]) {
    env.user = user
    assert.deepEqual(Object.keys(await inspect(await route.GET(get()), status)), ['error'])
    assert.deepEqual(Object.keys(await inspect(await route.POST(post(start())), status)), ['error'])
  }
  env.user = {id:ownerId}
  await inspect(await route.POST(post(start(), 'https://other.test')),403)
  assert.equal(env.reads,0); assert.equal(env.sent.length,0)
  const result = await inspect(await route.GET(get()),200)
  assert.deepEqual(result.runs,[])
  assert.deepEqual(Object.keys(result.availability),['claude','codex'])
  assert.deepEqual(Object.keys(result.availability.claude).sort(),['model','ready','reason'])
})

test('malformed commands, unsupported goals and unavailable agents do not start or bill a run', async () => {
  const {env, route} = fixture()
  const cmd = start()
  for (const invalid of ['{','null',{...cmd,action:'other'},{...cmd,approveUsage:false},{...cmd,approveUsage:1},
    {...cmd,goal:'  '},{...cmd,goal:'a'.repeat(2001)},{...cmd,runId:'bad'},{...cmd,projectId:'../private'}]) {
    await inspect(await route.POST(post(invalid)),400)
  }
  await inspect(await route.POST(post('a'.repeat(12_001))),413)
  await inspect(await route.POST(post({...cmd,projectId:'outro'})),404)
  env.unavailable = 'codex'; await inspect(await route.POST(post(cmd)),409)
  assert.equal(env.creates.length,0); assert.equal(env.sent.length,0)
})

test('start saves the server project and sends only routing IDs and attempt counters to the real queue wrapper', async () => {
  const {env, route} = fixture()
  const cmd = {...start(), project:{id:'projeto-forjado'}, apiKey:secret, leads:[marker], step:2, retry:true}
  const result = await inspect(await route.POST(post(cmd)),202)
  assert.equal(result.run.id,cmd.runId); assert.equal(result.run.projectId,project.id)
  assert.deepEqual(env.creates,[{id:ownerId,projectId:project.id,objective:goal,runId:cmd.runId}])
  const work = {projectId:project.id,runId:cmd.runId,step:0,expectedAttempts:0,retry:false}
  assert.equal(env.sent[0].topic,'central-equipe'); assert.deepEqual(env.sent[0].work,work)
  const queued = JSON.stringify(env.sent[0])
  for(const value of [secret,marker,goal,ownerId,project.offer,'projeto-forjado']) assert.ok(!queued.includes(value))
  await inspect(await route.POST(post(cmd)),202)
  assert.equal(env.creates.length,1); assert.equal(env.sent[0].options.idempotencyKey,env.sent[1].options.idempotencyKey)
  await inspect(await route.POST(post({...cmd,goal:'Objetivo divergente'})),409)
  env.runs.get(cmd.runId).steps[0].status = 'running'
  await inspect(await route.POST(post(cmd)),200)
  assert.equal(env.sent.length,2)
})

test('resume checks the persisted phase and attempt; completed prior agents do not block a retry', async () => {
  const {env, route} = fixture()
  const id = randomUUID()
  const command = {action:'resume',projectId:project.id,runId:id,expectedStep:1,expectedAttempts:2,approveUsage:true}
  await inspect(await route.POST(post(command)),404)
  const run = draft(id,'failed')
  run.steps[0] = {...run.steps[0],status:'completed',attempts:1}
  run.steps[1] = {...run.steps[1],status:'failed',attempts:2}
  env.runs.set(id,run)
  for (const stale of [{...command,expectedStep:2},{...command,expectedAttempts:1}]) await inspect(await route.POST(post(stale)),409)
  env.unavailable='codex'; await inspect(await route.POST(post(command)),409)
  assert.equal(env.sent.length,0)
  env.unavailable='claude'
  await inspect(await route.POST(post(command)),202)
  assert.deepEqual(env.sent[0].work,{projectId:project.id,runId:id,step:1,expectedAttempts:2,retry:true})
  run.steps[1].status='interrupted'; await inspect(await route.POST(post(command)),202)
  run.steps[1].status='running'; await inspect(await route.POST(post(command)),409)
  run.steps[1].status='completed'
  await inspect(await route.POST(post(command)),409); assert.equal(env.sent.length,2)
})

test('legacy runs remain readable but cannot be started or resumed', async () => {
  const {env, route} = fixture()
  const archived = draft(randomUUID())
  delete archived.protocol
  archived.steps.splice(1, 0, {index:1, provider:'xai', attempts:1, status:'completed', text:'Entrega antiga'})
  archived.steps[2].index = 2
  env.runs.set(archived.id, archived)
  const list = await inspect(await route.GET(get()),200)
  assert.deepEqual(list.runs,[archived])
  await inspect(await route.POST(post(start(archived.id))),409)
  await inspect(await route.POST(post({action:'resume',projectId:project.id,runId:archived.id,
    expectedStep:0,expectedAttempts:0,approveUsage:true})),409)
  assert.equal(env.sent.length,0)
  assert.equal(env.creates.length,0)
})

test('only the selected desk profile reaches a new run; the queue receives no private records', async () => {
  const {env, route} = fixture()
  const cmd = {...start(), projectId: trading.id, desk:{rules: 'Regra forjada'}, gateway:secret}
  const {run} = await inspect(await route.POST(post(cmd)),202)
  assert.deepEqual(run.project, {...trading, desk})
  assert.deepEqual(run.steps.map(step => step.provider),['anthropic','openai'])
  assert.deepEqual(env.sent[0].work,{projectId:trading.id,runId:cmd.runId,step:0,expectedAttempts:0,retry:false})
  for (const privateValue of [secret,marker,desk.rules,'Lançamento privado da mesa']) {
    assert.ok(!JSON.stringify(env.sent).includes(privateValue))
  }
})

test('saved sessions survive queue failure and manual recovery waits two minutes', async () => {
  const {env, route} = fixture()
  const cmd = start()
  env.queueDown=true
  await inspect(await route.POST(post(cmd)),503)
  assert.equal(env.runs.size,1)
  const resume = {action:'resume',projectId:cmd.projectId,runId:cmd.runId,expectedStep:0,expectedAttempts:0,approveUsage:true}
  env.queueDown=false; await inspect(await route.POST(post(resume)),409)
  env.runs.get(cmd.runId).updatedAt=new Date(Date.now()-121_000).toISOString()
  await inspect(await route.POST(post(resume)),202)
  assert.equal(env.creates.length,1); assert.equal(env.sent.length,1)
  assert.deepEqual(env.sent[0].work,{projectId:project.id,runId:cmd.runId,step:0,expectedAttempts:0,retry:false})
  assert.match(env.sent[0].options.idempotencyKey,/-recovery-/)
})

test('commercial start requires both credentials and queues one project run on retry', async () => {
  const {env, route} = fixture()
  const command = {...start(), operation:true}
  env.unavailable = 'claude'
  await inspect(await route.POST(post(command)),409)
  assert.deepEqual(env.operations,[])
  assert.equal(env.sent.length,0)
  env.unavailable = null
  await inspect(await route.POST(post(command)),202)
  await inspect(await route.POST(post(command)),202)
  assert.deepEqual(env.operations,[{action:'startOperation',projectId:project.id}])
  assert.equal(env.creates.length,1)
  assert.equal(env.sent[0].options.idempotencyKey,env.sent[1].options.idempotencyKey)
})
