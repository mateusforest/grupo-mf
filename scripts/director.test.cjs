const assert = require('node:assert/strict')
const { test } = require('node:test')
const fs = require('node:fs')
const ts = require('typescript')

function load(file, deps) {
  const js = ts.transpileModule(fs.readFileSync(file,'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
  const out = {}
  new Function('require','exports',js)(name => { if (name in deps) return deps[name]; throw Error(name) },out)
  return out
}

test('o diretor usa um único parecer por conta e dia e mantém os projetos prioritários mesmo sem telemetria',async () => {
  const files = new Map()
  const bucket = {
    list:async (path,opts) => ({data:[...files.keys()].filter(k=>k.startsWith(path+'/')).map(k=>({name:k.slice(path.length+1)})).filter(f=>!opts.search || f.name===opts.search)}),
    upload:async (path,body,opts) => {
      if (!opts.upsert && files.has(path)) return {error:{statusCode:409}}
      files.set(path,body); return {}
    },
    update:async (path,body) => {files.set(path,body);return {}},
    remove:async paths=>{paths.forEach(p=>files.delete(p));return {}},
    download:async path=>({data:new Blob([files.get(path)])}),
  }
  const portfolio=load('lib/central/portfolio.ts',{})
  let calls=0
  const director=load('lib/company/director.ts',{
    'server-only':{},'node:crypto':require('node:crypto'),'@/lib/central/portfolio':portfolio,
    './owner':{canUseCommercialCenter:id=>id==='hub',canUseTeamApi:id=>id==='hub'},
    '@/lib/supabase/admin':{createSupabaseAdminClient:()=>({storage:{from:()=>bucket}})},
    '@/lib/central/server':{readCentral:async()=>({projects:[],leads:[],goal:{gapCents:150}})},
    '@/lib/mf-control/integrations':{getProjectIntegrations:async()=>[]},
    '@/lib/central/providers':{listProviders:async()=>[{configured:true,model:'test'}],resolveProviderCredential:async()=>'fixture',
      requestProviderText:async(_,__,instructions,prompt)=>{calls++;assert.deepEqual(JSON.parse(prompt).rows.map(row=>row.slug),
        ['agenda','central-de-trading','editormf','eme','eme-select','eme-spatial','helpu-local','spatial-ai','travelpro']);return 'Parecer de teste'}},
    '@/lib/meta-w':{todayInSaoPaulo:()=>'2026-12-01'},'@/lib/trading/bridge':{},
  })
  await assert.rejects(director.runDirector('outra-conta'))
  assert.equal((await director.directorSettings('hub')).enabled,false)
  await Promise.all([director.runDirector('hub'),director.runDirector('hub')])
  await director.runDirector('hub')
  assert.equal(calls,1)
  assert.equal((await director.directorSettings('hub')).runs[0].text,'Parecer de teste')
  await director.setDirectorSchedule('hub',true)
  assert.equal((await director.directorSettings('hub')).enabled,true)
  await director.setDirectorSchedule('hub',false)
  assert.equal((await director.directorSettings('hub')).enabled,false)
})

test('o acesso do hub despacha a mesma rodada; entrega e aprovação sobrevivem a novos logins', async t => {
  const previous = process.env.MF_CENTRAL_HUB_ID
  process.env.MF_CENTRAL_HUB_ID = 'hub'
  t.after(() => {
    if (previous === undefined) delete process.env.MF_CENTRAL_HUB_ID
    else process.env.MF_CENTRAL_HUB_ID = previous
  })
  let run, ready = false
  const queued = new Set()
  const project = {id:'eme-select',name:'EME Select',offer:'Implantação',buyer:'Imobiliária',nextAction:'Preparar demonstração'}
  const dispatch = load('lib/company/eme-login-operation.ts',{
    'server-only':{}, './owner':{canUseTeamApi:id => id==='hub'},
    '@/lib/central/team-runtime':{teamAvailability:async()=>[{configured:true},{configured:ready}]},
    '@/lib/central/server':{readCentral:async()=>({projects:[project],operations:{}}),updateCentral:async()=>{}},
    '@/lib/central/team-store':{
      getTeamRun:async()=>run,
      createTeamRun:async(id,p,brief,runId,coordinator)=>{
        assert.equal(id,'hub'); assert.deepEqual(p,project); assert.equal(coordinator,'dot')
        assert.match(brief,/projetos\/eme-select/)
        if (run) assert.equal(run.id,runId)
        return run ??= {id:runId,steps:[{index:0,status:'pending',attempts:0},{index:1,status:'pending',attempts:0}]}
      },
    },
    '@/lib/central/team-queue':{enqueueTeamStep:async work=>{assert.equal(work.retry,false);queued.add(JSON.stringify(work))}},
  }).dispatchEmeAfterLogin
  const user = {id:'hub',email:'hub@groupmf.com.br'}
  assert.equal(await dispatch({...user,id:'outra'}),null)
  assert.equal(await dispatch({...user,email:'outra@example.org'}),null)
  assert.match(await dispatch(user),/entrada=cofre/)
  assert.equal(run,undefined)
  ready = true
  await Promise.all([dispatch(user),dispatch(user)])
  assert.equal(queued.size,1)
  run.steps[0].status='completed'
  await dispatch(user)
  assert.equal(queued.size,2)
  run.steps[1].status='completed'
  assert.match(await dispatch(user),/#equipe$/)
  assert.equal(queued.size,2)
  run.approval={at:new Date().toISOString()}
  assert.equal(await dispatch(user),null)
})
