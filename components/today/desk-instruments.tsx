import Link from 'next/link'
import { Activity, ArrowUpRight, Blocks, Clock3, Layers3, ListChecks, Users } from 'lucide-react'
import { CommercialDashboardCard } from '@/components/central/dashboard-card'
import type { GoalState } from '@/lib/meta-w'

export type ProjectReading = { slug:string; name:string; readiness:number|null }
type Readings = {
  projects:ProjectReading[]; goal:GoalState|null; contacts:number|null; due:number|null; waiting:number; checked:string; asOf?:string
}

export function DeskInstruments({ projects, goal, contacts, due, waiting, checked, asOf }:Readings) {
  const metrics = [
    {label:'Projetos na carteira',value:projects.length,icon:Blocks,href:'/produtos',note:'Portfólio comercial'},
    {label:'Contatos abertos',value:contacts,icon:Users,href:'/clientes',note:'Em acompanhamento'},
    {label:'Retornos pendentes',value:due,icon:Clock3,href:'/clientes#prospeccao',note:'Até hoje'},
    {label:'Decisões pendentes',value:waiting,icon:ListChecks,href:'/meta-w#frentes',note:'Dependem de você'},
  ]
  return <>
    <div className="terminal-kpis">{metrics.map(item=><Link key={item.label} className="terminal-kpi" href={item.href}>
      <span><item.icon size={15}/>{item.label}</span><strong>{item.value ?? '—'}</strong><small>{item.note}</small><ArrowUpRight className="kpi-arrow" size={14}/>
    </Link>)}</div>
    <div className="terminal-instruments">
      <CommercialDashboardCard goal={goal} asOf={asOf}/>
      <section className="terminal-panel readiness-panel">
        <header className="instrument-heading"><h2><Layers3 size={17}/> Prontidão comercial</h2><Activity size={16} aria-hidden/></header>
        <div className="readiness-list">{projects.map(project=><Link key={project.slug} href={'/central?projeto='+project.slug}>
          <span>{project.name}</span><i aria-hidden><i style={{width:(project.readiness ?? 0)+'%'}}/></i><b>{project.readiness === null ? '—' : project.readiness+'%'}</b>
        </Link>)}</div>
        <footer>Estimativas de {checked.split('-').reverse().join('/')}</footer>
      </section>
    </div>
  </>
}
