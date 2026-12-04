'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight, ChartNoAxesCombined } from 'lucide-react'

const currency = new Intl.NumberFormat('pt-BR', { style:'currency', currency:'BRL', maximumFractionDigits:2 })
const percent = new Intl.NumberFormat('pt-BR', {maximumFractionDigits:1})
const money = (cents:number) => currency.format(cents / 100)
const scale = new Intl.NumberFormat('pt-BR', {notation:'compact',maximumFractionDigits:1})
const shortDate = (date:string) => date.slice(8) + '/' + date.slice(5,7)

export function BalanceChart({ points, target, progress }: {
  points: { date:string; balance:number }[]; target:number; progress:number
}) {
  const [period,setPeriod] = useState<'week'|'all'>('all')
  const [selected,setSelected] = useState<number|null>(null)
  const data = period === 'week' ? points.slice(-7) : points
  const current = data[Math.min(selected ?? data.length-1, data.length-1)]
  const balances = data.map(point => point.balance)
  const floor = Math.min(0,...balances)
  const ceiling = Math.max(...balances,0) + Math.max(100,(Math.max(...balances)-floor)*.18)
  const x = (i:number) => data.length === 1 ? 50 : 2 + i/(data.length-1)*96
  const y = (value:number) => 94 - (value-floor)/(ceiling-floor)*85
  const line = data.map((point,i) => (i ? 'L' : 'M') + x(i) + ',' + y(point.balance)).join(' ')
  return <section className="terminal-panel balance-panel">
    <header className="instrument-heading"><h2><ChartNoAxesCombined size={17} /> Evolução do saldo</h2>
      <div className="period-switch" aria-label="Período do gráfico">{(['week','all'] as const).map(value =>
        <button type="button" key={value} aria-pressed={period===value} onClick={()=>{setPeriod(value);setSelected(null)}}>{value==='week'?'7 dias':'Período'}</button>)}</div>
    </header>
    <div className="balance-reading"><strong>{money(current.balance)}</strong><span>em {shortDate(current.date)}</span></div>
    <div className="plot-area">
      <div className="plot-scale" aria-hidden="true">{[15,40,65,90].map(tick =>
        <span key={tick} style={{top:tick+'%'}}>{scale.format((floor+(94-tick)/85*(ceiling-floor))/100)}</span>)}</div>
      <div className="balance-plot">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="cash-fill" x1="0" x2="0" y1="0" y2="1"><stop stopColor="var(--ice-deep)" stopOpacity=".30"/><stop offset="1" stopColor="var(--ice-deep)" stopOpacity=".015"/></linearGradient></defs>
        {[15,40,65,90].map(tick=><line key={tick} x1="0" x2="100" y1={tick} y2={tick} stroke="var(--border)" strokeDasharray="2 4" vectorEffect="non-scaling-stroke"/>)}
        <path d={line+' L'+x(data.length-1)+',100 L'+x(0)+',100 Z'} fill="url(#cash-fill)" />
        <path d={line} fill="none" stroke="var(--ice-deep)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      </svg>
      {data.map((point,i)=><button key={point.date} className="balance-point" type="button" style={{left:x(i)+'%',top:y(point.balance)+'%'}} aria-label={shortDate(point.date)+' · '+money(point.balance)} aria-pressed={current.date===point.date} onClick={()=>setSelected(i)} onFocus={()=>setSelected(i)} onMouseEnter={()=>setSelected(i)} />)}
    </div>
    </div>
    <div className="plot-dates"><span>{shortDate(data[0].date)}</span><span>{shortDate(data[data.length-1].date)}</span></div>
    <footer className="balance-target"><div><span className="tiny-dot" /> Meta W <b>{percent.format(progress)}%</b> de {money(target)}</div><Link href="/meta-w">Ver meta <ArrowUpRight size={14}/></Link></footer>
  </section>
}
