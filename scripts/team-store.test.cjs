const assert = require('node:assert/strict')
const { createCipheriv, hkdfSync, randomBytes, randomUUID } = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const { test } = require('node:test')
const ts = require('typescript')

const root = path.resolve(__dirname, '..')
const project = { id: 'fixture', name: 'Projeto de teste', offer: 'Oferta', buyer: 'Empresa', nextAction: 'Apresentar',
  evidence: 'não enviar a evidência', leads: ['contato que não integra a sessão'] }

function fixture() {
  const owner = randomUUID()
  const secret = randomBytes(32).toString('hex')
  const objects = new Map()
  const calls = { lists: 0, conflicts: 0 }
  let time = 1_790_000_000_000
  let barrier

  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [time])) }
    static now() { return time }
  }

  const store = {
    async list(folder, { limit, offset = 0, sortBy }) {
      calls.lists++
      const list = [...objects.keys()].filter(key => key.startsWith(folder + '/') && !key.slice(folder.length + 1).includes('/'))
      if (sortBy.column === 'name') list.sort()
      if (sortBy.order === 'desc') list.reverse()
      return { data: list.slice(offset, offset + limit).map(key => ({ name: key.slice(folder.length + 1) })), error: null }
    },
    async download(key) {
      const data = objects.get(key)
      return data ? { data: new Blob([data]), error: null } : { error: { status: 404, statusCode: '404', message: 'Object not found' } }
    },
    async upload(key, data, options) {
      assert.equal(options.upsert, false)
      if (barrier && key.includes('/runs/')) {
        const current = barrier
        if (++current.arrivals === 2) { barrier = null; current.release() }
        await current.ready
      }
      if (objects.has(key)) {
        calls.conflicts++
        return { error: { status: 409, message: 'Resource already exists' } }
      }
      objects.set(key, Buffer.from(data))
      return { error: null }
    },
  }

  const mocks = {
    'server-only': {},
    '@/lib/company/owner': { canUseTeamApi: id => id === owner, isCompanyOwnerId: id => id === owner },
    '@/lib/env': { requireEnvValue(name) { assert.equal(name, 'MF_GOAL_STORAGE_KEY'); return secret } },
    '@/lib/supabase/admin': { createSupabaseAdminClient: () => ({ storage: { from(name) {
      assert.equal(name, 'mf-personal-goals')
      return store
    } } }) },
  }

  function load(relative) {
    const source = fs.readFileSync(path.join(root, relative + '.ts'), 'utf8')
    const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
    const exports = {}
    new Function('require', 'exports', 'Date', js)(id => {
      if (Object.hasOwn(mocks, id)) return mocks[id]
      if (id === './team-types') return load('lib/central/team-types')
      if (id.startsWith('node:')) return require(id)
      throw new Error('Dependência inesperada na fixture: ' + id)
    }, exports, Clock)
    return exports
  }
  function seedLegacy(id, token) {
    const now = new Clock().toISOString()
    const snapshot = { id, projectId: project.id, project: {id: project.id, name: project.name}, goal:'Objetivo antigo',
      createdAt:now, updatedAt:now, steps: [
        {provider:'anthropic',index:0,status:'completed',attempts:1,text:'Saída antiga'},
        {provider:'xai',index:1,status:'running',attempts:1,startedAt:now,token},
        {provider:'openai',index:2,status:'pending',attempts:0},
      ] }
    const objectPath = `team-runs/v1/${owner}/${project.id}/created/${id}.json`
    const key = hkdfSync('sha256', Buffer.from(secret,'hex'), 'mf-commercial-team/v1', `${owner}/${project.id}/${id}`, 32)
    const iv = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', Buffer.from(key), iv)
    cipher.setAAD(Buffer.from(objectPath))
    const body = Buffer.concat([cipher.update(JSON.stringify(snapshot),'utf8'),cipher.final()])
    objects.set(objectPath,Buffer.from(JSON.stringify({v:1,data:Buffer.concat([iv,cipher.getAuthTag(),body]).toString('base64')})))
  }
  return { api: load('lib/central/team-store'), owner, objects, calls, seedLegacy,
    tick: ms => { time += ms },
    collide() {
      let release
      const ready = new Promise(resolve => { release = resolve })
      barrier = { ready, release, arrivals: 0 }
    },
  }
}

test('private snapshots, project history pagination and idempotent creation', async () => {
  const { api, owner, objects, calls } = fixture()
  const id = randomUUID()
  await assert.rejects(api.listTeamRuns(randomUUID(), project.id), { status: 404 })
  await assert.rejects(api.createTeamRun(owner, { ...project, id: '../other' }, 'Objetivo', id), { status: 400 })
  assert.equal(calls.lists, 0)
  assert.equal(await api.getTeamRun(owner, project.id, id), null)
  const run = await api.createTeamRun(owner, project, 'Objetivo privado', id)
  const repeat = await api.createTeamRun(owner, project, run.goal, id)
  assert.deepEqual(run, repeat)
  await assert.rejects(api.createTeamRun(owner, project, 'Outro objetivo', id), { status: 409 })
  assert.deepEqual(Object.keys(run.project).sort(), ['buyer', 'id', 'name', 'nextAction', 'offer'])
  assert.equal(run.protocol, 'api')
  assert.deepEqual(run.steps.map(step => step.provider), ['anthropic', 'openai'])
  assert.equal(objects.size, 1)
  assert.ok(![...objects.values()][0].toString().includes(run.goal))
  const second = await api.createTeamRun(owner, project, 'Outra sessão', randomUUID())
  assert.equal((await api.listTeamRuns(owner, project.id, 0, 1))[0].id, second.id)
  assert.equal((await api.listTeamRuns(owner, project.id, 1, 1))[0].id, id)
  assert.deepEqual(await api.listTeamRuns(owner, 'outro-projeto'), [])
  const keys = [...objects.keys()]
  objects.set(keys[0], objects.get(keys[1]))
  await assert.rejects(api.getTeamRun(owner, project.id, id))
})

test('concurrent claims authorize exactly one provider call; completers cannot overwrite a newer claim', async () => {
  const f = fixture()
  const { api, owner } = f
  const id = randomUUID()
  const args = [owner, project.id, id]
  await api.createTeamRun(owner, project, 'Objetivo', id)
  await assert.rejects(api.claimTeamStep(...args, false, 1), { status: 409 })
  f.collide()
  const claims = await Promise.all([api.claimTeamStep(...args, false, 0), api.claimTeamStep(...args, false, 0)])
  assert.equal(claims.filter(c => c.token).length, 1)
  assert.equal(f.calls.conflicts, 1)
  const first = claims.find(c => c.token)
  assert.equal(first.step, 0)
  assert.ok(!JSON.stringify(first.run).includes(first.token))
  assert.equal((await api.getTeamRun(...args)).steps[0].attempts, 1)
  f.tick(240_001)
  const expired = await api.getTeamRun(...args)
  assert.equal(expired.status, 'interrupted')
  assert.equal(expired.steps[0].status, 'interrupted')
  const writes = f.objects.size
  assert.equal((await api.claimTeamStep(...args, false, 0)).token, null)
  assert.equal(f.objects.size, writes)
  await assert.rejects(api.claimTeamStep(...args, true, 0, 0), { status: 409 })
  const again = await api.claimTeamStep(...args, true, 0, 1)
  assert.ok(again.token)
  await assert.rejects(api.finishTeamStep(...args, first.token, { ok: true, model: 'old', text: 'old' }), { status: 409 })
  await api.finishTeamStep(...args, again.token, { ok: false, error: 'Falha de teste', model: 'teste' })
  const failed = await api.getTeamRun(...args)
  assert.equal(failed.steps[0].error, 'Falha de teste')
  assert.equal(failed.status, 'failed')
  assert.equal((await api.claimTeamStep(...args, false, 0)).token, null)
  await assert.rejects(api.claimTeamStep(...args, true, 0, 1), { status: 409 })
  const last = await api.claimTeamStep(...args, true, 0, 2)
  const firstResult = { ok: true, text: 'a'.repeat(15500), model: 'modelo-teste-1' }
  await api.finishTeamStep(...args, last.token, firstResult)
  const finishedWrites = f.objects.size
  const retriedResult = await api.finishTeamStep(...args, last.token, firstResult)
  assert.equal(f.objects.size, finishedWrites)
  assert.equal(retriedResult.steps[0].text.length, 15000)
  assert.equal((await api.claimTeamStep(...args, false, 0)).token, null)
  const claim = await api.claimTeamStep(...args, false, 1)
  await api.finishTeamStep(...args, claim.token, { ok: true, text: 'Saída 1', model: 'modelo-1' })
  const complete = await api.getTeamRun(...args)
  assert.equal(complete.status, 'completed')
  assert.equal(complete.steps[0].attempts, 3)
  assert.deepEqual(complete.steps.map(s => s.model), ['modelo-teste-1', 'modelo-1'])
  assert.deepEqual((await api.listTeamRuns(owner, project.id))[0], complete)
  assert.equal((await api.claimTeamStep(...args, false, 1)).token, null)
  await assert.rejects(api.claimTeamStep(...args,false,2),{status:400})
})

test('encrypted three-agent archives are readable but stale completions and claims cannot rewrite them', async () => {
  const {api, owner, objects, seedLegacy} = fixture()
  const id = randomUUID(), oldToken = randomUUID()
  seedLegacy(id, oldToken)
  const snapshot = Buffer.from([...objects.values()][0])
  const args = [owner, project.id, id]
  const legacy = await api.getTeamRun(...args)
  assert.notEqual(legacy.protocol,'api')
  assert.deepEqual(legacy.steps.map(step => step.provider),['anthropic','xai','openai'])
  assert.equal(legacy.steps[0].text,'Saída antiga')
  assert.ok(!JSON.stringify(legacy).includes(oldToken))
  assert.deepEqual((await api.listTeamRuns(owner,project.id))[0],legacy)
  await assert.rejects(api.claimTeamStep(...args,true,1,1),{status:409})
  await assert.rejects(api.finishTeamStep(...args,oldToken,{ok:true,text:'Resultado atrasado',model:'modelo-antigo'}),{status:409})
  await assert.rejects(api.createTeamRun(owner,project,legacy.goal,id),{status:409})
  assert.equal(objects.size,1)
  assert.deepEqual([...objects.values()][0],snapshot)
})

test('a entrega do Dot só pode ser aprovada após as duas etapas e a decisão é persistida uma única vez', async () => {
  const {api, owner, objects} = fixture()
  const run = await api.createTeamRun(owner,project,'Preparar proposta',randomUUID(),'dot')
  const args = [owner, project.id, run.id]
  assert.equal(run.coordinator,'dot')
  for (const index of [0,1]) {
    await assert.rejects(api.approveTeamDelivery(...args),{status:409})
    const claim = await api.claimTeamStep(...args,false,index)
    await api.finishTeamStep(...args,claim.token,{ok:true,model:'teste',text:'Entrega '+index})
  }
  await assert.rejects(api.approveTeamDelivery(randomUUID(),project.id,run.id),{status:404})
  const approved = await api.approveTeamDelivery(...args)
  assert.ok(approved.approval.at)
  const writes = objects.size
  assert.deepEqual((await api.approveTeamDelivery(...args)).approval,approved.approval)
  assert.equal(objects.size,writes)
  assert.deepEqual(await api.getTeamRun(...args),approved)
})

test('desk snapshots keep only approved rules, stage and review date', async () => {
  const {api, owner} = fixture()
  const profile = {stage:'demo',rules:'Somente dados simulados',nextReview:'2026-12-02'}
  const supplied = {...project, kind:'trading', desk:{...profile,contact:'Contato privado', entries:[{label:'Lançamento reservado'}]},
    tradeEntries:[{cents:91527}], customer:{contact:'Nome privado'}}
  const run = await api.createTeamRun(owner,supplied,'Revisar regras',randomUUID())
  const saved = await api.getTeamRun(owner,project.id,run.id)
  assert.equal(saved.project.kind,'trading')
  assert.deepEqual(saved.project.desk,profile)
  assert.deepEqual(Object.keys(saved.project).sort(), ['buyer','desk','id','kind','name','nextAction','offer'])
  assert.doesNotMatch(JSON.stringify(saved),/Contato privado|Lançamento reservado|91527|Nome privado/)
})
