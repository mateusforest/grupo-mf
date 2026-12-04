import { notFound } from 'next/navigation'
import { PortalShell } from '@/components/portal-shell'
import { DeskInstruments } from '@/components/today/desk-instruments'
import { OperationQueues } from '@/components/today/operation-queues'
import { GOAL_START } from '@/lib/meta-w'

export const dynamic = 'force-dynamic'
export const metadata = { title:'Mesa de operação · Prévia', robots:{index:false,follow:false} }

// Isolated fixtures for visual review. This route never reads a customer account.
const projects = [
  {slug:'eme-select',name:'EME Select',readiness:92}, {slug:'eme-spatial',name:'EME Spatial',readiness:74},
  {slug:'atenda',name:'Atenda',readiness:86}, {slug:'eme',name:'EME',readiness:68},
  {slug:'helpu-local',name:'Helpu Local',readiness:78}, {slug:'pingou',name:'Pingou',readiness:89},
  {slug:'spatial-pomar',name:'Pomar',readiness:62}, {slug:'travelpro',name:'TravelPro',readiness:81},
]
const actions = [
  {slug:'eme-select',name:'EME Select',action:'Revisar a proposta de implantação com a imobiliária.',due:2,contacts:9},
  {slug:'eme-spatial',name:'EME Spatial',action:'Confirmar o horário da demonstração.',due:1,contacts:6},
  {slug:'atenda',name:'Atenda',action:'Retomar a conversa após o piloto.',due:1,contacts:4},
]
const waiting = [
  {id:'piloto',name:'Atenda',next:'Definir a data da próxima rodada do piloto.',waitsOnOwner:true},
  {id:'tour',name:'EME Spatial',next:'Aprovar o escopo do tour de demonstração.',waitsOnOwner:true},
]

export default function DeskPreview() {
  if (process.env.VERCEL_ENV !== 'preview' && process.env.NODE_ENV !== 'development') notFound()
  const end = '2026-12-16'
  const amounts = [180000,0,60000,-35000,150000,0,440000,-80000,30000,0,80000,130000,-50000,45000,0,130000,260000]
  const entries = amounts.map((cents,i) => ({
    id: String(i), label:'Movimento demonstrativo', cents,
    date:new Date(Date.parse(GOAL_START)+(i+1)*86400000).toISOString().slice(0,10),
  }))
  return <PortalShell personal email="demo@example.invalid">
    <div className="mf-workspace terminal-workspace">
      <header className="desk-heading"><div><h1>Mesa de operação</h1><p>Carteira, caixa e decisões do dia.</p></div><time>Prévia interativa · dados fictícios</time></header>
      <DeskInstruments projects={projects} goal={{openingCents:1500000,targetCents:65000000,entries,opportunities:[]}}
        contacts={19} due={4} waiting={2} checked={end} asOf={end}/>
      <OperationQueues actions={actions} waiting={waiting} issues={[{key:'sync',title:'Pomar',detail:'A última sincronização precisa ser conferida.'}]}/>
    </div>
  </PortalShell>
}
