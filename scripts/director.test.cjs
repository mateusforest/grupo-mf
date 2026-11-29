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

test('o diretor usa um único parecer por conta e dia e mantém os sete projetos mesmo sem telemetria',async () => {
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
      requestProviderText:async(_,__,instructions,prompt)=>{calls++;assert.equal(JSON.parse(prompt).rows.length,7);return 'Parecer de teste'}},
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
