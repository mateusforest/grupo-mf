import test from 'node:test'
import assert from 'node:assert/strict'
// This loader only resolves a repository-local extensionless import for Node's type stripper.
import { registerHooks } from 'node:module'
registerHooks({ resolve(specifier, context, next) {
  return next(specifier === '../meta-w' && context.parentURL?.endsWith('/finance-measures.ts') ? '../meta-w.ts' : specifier, context)
} })
const {sumKnown,financialMeasures,meanPayment,cashByProject}=await import('../lib/mf-control/finance-measures.ts')

test('preserves unknown versus measured zero and pairs recurring revenue with its own denominator', () => {
  const now=Date.parse('2026-11-30T03:00:00Z'), lastSyncAt='2026-11-30T00:00:00Z'
  const empty={revenue:null,mrr:null,arr:null,activeCustomers:null,estimatedProfit:null,lastSyncAt}
  assert.equal(sumKnown([null,null]),null)
  assert.equal(sumKnown([null,0]),0)
  assert.equal(financialMeasures([empty],now).totalArr,null)
  const m=financialMeasures([
    {...empty,mrr:0,activeCustomers:5}, {...empty,mrr:100,activeCustomers:null},
    {...empty,mrr:50,arr:550,activeCustomers:5}, {...empty,activeCustomers:1000},
    {...empty,mrr:10_000,lastSyncAt:'2026-09-30T00:00:00Z'},
  ],now)
  assert.deepEqual([m.totalMrr,m.totalArr,m.arpu,m.mrrSources,m.arpaSources],[150,1750,5,3,2])
  assert.equal(meanPayment(0,0),null)
  assert.equal(meanPayment(12500,2),62.5)
})

test('cash projection keeps receipts, booked amounts and proposals separate and excludes duplicates and overdue or late forecasts', () => {
  const received={id:'a',cents:500,date:'2026-11-30'}
  const state={openingCents:999,targetCents:10000,entries:[received,received,{id:'fee',deskProjectId:'trading',cents:-75,date:'2026-11-30'}],
    commercialLeads:[{id:'a',projectId:'eme',transferred:{}},{id:'b',projectId:'eme',transferred:{}}],
    opportunities:[{...received,stage:'agreed'},{id:'b',cents:250,date:'2026-12-25',stage:'agreed'},
      {id:'p',cents:80,date:'2026-12-20',stage:'proposal'},{id:'old',cents:800,date:'2026-11-29',stage:'agreed'},
      {id:'late',cents:900,date:'2026-12-26',stage:'proposal'}]}
  assert.deepEqual(cashByProject(state,'2026-11-30'),[
    {projectId:'eme',receivedCents:500,agreedCents:250,proposalCents:0},
    {projectId:'trading',receivedCents:-75,agreedCents:0,proposalCents:0},
    {projectId:null,receivedCents:0,agreedCents:0,proposalCents:80},
  ])
})
