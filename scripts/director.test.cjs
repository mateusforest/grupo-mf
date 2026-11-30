const assert = require('node:assert/strict')
const { test } = require('node:test')
const fs = require('node:fs')
const ts = require('typescript')

function load(file, deps) {
  const js = ts.transpileModule(fs.readFileSync(file,'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText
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
        ['atenda','central-de-trading','editormf','eme','eme-select','eme-spatial','helpu-local','travelpro']);return 'Parecer de teste'}},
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

test('o diretor separa site, coleta operacional, receita confirmada em zero e ausência de dados', async () => {
  const portfolio = load('lib/central/portfolio.ts', {})
  const stamp = new Date().toISOString()
  const online = {status:'online', checked_at:stamp, message:'Resposta confirmada'}
  const sources = [
    {id:'site', slug:'eme-spatial', health:online, report:null},
    {id:'station', slug:'editormf', health:online, report:{capturedAt:stamp,metrics:{videoProjects:2}}},
    {id:'api', slug:'eme-select', health:online, report:{capturedAt:stamp,metrics:{recognizedRevenueCents:0}}},
  ]
  let collectionFailed = false
  const director = load('lib/company/director.ts', {
    'server-only':{}, 'node:crypto':require('node:crypto'), '@/lib/central/portfolio':portfolio,
    './owner':{canUseCommercialCenter:()=>true},
    '@/lib/supabase/admin':{createSupabaseAdminClient:()=>({storage:{from:()=>({list:async()=>({data:[]})})}})},
    '@/lib/central/server':{readCentral:async()=>({projects:[],leads:[],goal:{}})},
    '@/lib/mf-control/integrations':{getProjectIntegrations:async()=>{if(collectionFailed) throw Error('coleta indisponível');return sources}},
    '@/lib/central/providers':{}, '@/lib/meta-w':{todayInSaoPaulo:()=> '2026-12-01'}, '@/lib/trading/bridge':{},
  })
  const board = await director.directorBoard('hub')
  const bySlug = Object.fromEntries(board.rows.map(row=>[row.slug,row]))
  assert.equal(bySlug['eme-spatial'].sourceKind,'Site público')
  assert.equal(bySlug['eme-spatial'].label,'Site respondeu')
  assert.equal(bySlug['eme-spatial'].reportAt,null)
  assert.equal(bySlug.editormf.sourceKind,'Estação local')
  assert.equal(bySlug.editormf.label,'Estação enviou dados')
  assert.equal(bySlug.editormf.reportAt,stamp)
  assert.equal(bySlug.editormf.recognizedRevenueCents,null)
  assert.equal(bySlug['eme-select'].sourceKind,'API pública')
  assert.equal(bySlug['eme-select'].recognizedRevenueCents,0)
  assert.match(bySlug.atenda.evidence,/Nenhuma fonte/)
  collectionFailed = true
  const unavailable = await director.directorBoard('hub')
  assert.equal(unavailable.rows[0].collectionAvailable,false)
  assert.match(unavailable.rows[0].evidence,/Não foi possível ler/)
})


test('a tela do diretor mantém as evidências disponíveis quando o agendamento não pode ser lido', async () => {
  const {createElement} = require('react')
  const {renderToStaticMarkup} = require('react-dom/server')
  let kinds
  const page = load('app/(dashboard)/diretor/page.tsx', {
    '@/lib/central/portfolio': load('lib/central/portfolio.ts', {}),
    '@/lib/company/market-focus': load('lib/company/market-focus.ts', {}),
    'react/jsx-runtime':require('react/jsx-runtime'),
    'next/link':{default:({children,...props})=>createElement('a',props,children)},
    'next/navigation':{notFound:()=>{throw Error('não autorizado')}},
    '@/lib/auth/session':{getAuthenticatedUser:async()=>({id:'hub'})},
    '@/lib/company/owner':{canUseCommercialCenter:()=>true,canUseTeamApi:()=>true},
    '@/lib/company/director':{
      directorBoard:async()=>({goal:{balanceCents:0,targetCents:1,gapCents:1,progress:0},rows:[
        {slug:'eme-select',name:'EME Select',checked:'2026-12-01T09:00:00Z',label:'API respondeu',evidence:'Catálogo respondeu.',
          sourceKind:'API pública',reportAt:'2026-12-01T08:00:00Z',recognizedRevenueCents:0,collectionAvailable:true,
          inPortfolio:true,savedAction:null,next:'Preparar demonstração',contacts:0,due:0},
      ]}),
      directorSettings:async()=>{throw Error('consulta indisponível')},
    },
    '@/components/company/director-controls':{DirectorControls:()=>createElement('button',{},'Ativar análise de teste')},
    '@/components/central/team-panel':{TeamPanel:props=>{kinds=props;return createElement('span',{},'Histórico da equipe')}},
  }).default
  const html = renderToStaticMarkup(await page({searchParams:Promise.resolve({})}))
  assert.match(html,/Histórico da equipe/)
  assert.equal(kinds.project.id,'eme-select')
  assert.match(html,/Não foi possível confirmar o agendamento/)
  assert.doesNotMatch(html,/Ativar análise de teste/)
  assert.match(html,/API pública/)
  assert.match(html,/Última coleta:/)
  assert.match(html,/0,00 no relatório da origem/)
  assert.match(html,/Mercado e foco até 25\/12/)
  assert.doesNotMatch(html,/Spatial IA<\/h3>/)
})
