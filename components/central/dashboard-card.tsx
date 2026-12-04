import Link from 'next/link'
import { ArrowUpRight, Crosshair } from 'lucide-react'
import { GOAL_DEADLINE, summarize, todayInSaoPaulo } from '@/lib/meta-w'
import { daysUntil } from '@/lib/today'
import { readPersonalGoal } from '@/lib/meta-w-server'

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 })
const percent = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })
const money = (cents: number) => currency.format(cents / 100)

export async function CommercialDashboardCard({ ownerId }: { ownerId: string }) {
  const goal = await readPersonalGoal(ownerId).catch(() => null)
  const totals = goal && summarize(goal)
  const days = daysUntil(todayInSaoPaulo(), GOAL_DEADLINE)
  const series = totals ? [
    { label: 'Em conta', value: totals.balance, color: '#85edc1' },
    { label: 'Com os combinados', value: totals.agreed, color: '#a1b6ff' },
    { label: 'Com as propostas', value: totals.possible, color: '#f8c781' },
  ] : []

  return (
    <section className="desk-goal" aria-labelledby="desk-goal-title">
      <header><span><Crosshair size={15} aria-hidden /> Meta W</span><span>{days > 0 ? days + ' dias · ' : ''}25 dez 2026</span></header>
      <div className="desk-goal-body">
        <div>
          <h2 id="desk-goal-title">Entrada da<br />BMW M3 CS</h2>
          {totals && goal ? <>
            <p className="desk-target">Meta de {money(goal.targetCents)}</p>
            <p className="desk-balance">{money(totals.balance)}</p>
            <p className="desk-gap">Faltam {money(totals.gap)}</p>
          </> : <p className="desk-target">Saldo indisponível no momento.</p>}
        </div>
        {totals && goal && <div className="desk-dial" role="img" aria-label={percent.format(totals.progress) + '% da meta em conta'}>
          <svg viewBox="0 0 220 220">
            <circle cx="110" cy="110" r="103" fill="none" stroke="#8faba9" strokeWidth="4" strokeDasharray="1 6" />
            {series.map((item, i) => {
              const progress = Math.max(0, Math.min(100, item.value / goal.targetCents * 100))
              const radius = 87 - i * 11
              return <g key={item.label} transform="rotate(-90 110 110)" fill="none" strokeWidth="5">
                <circle cx="110" cy="110" r={radius} stroke={item.color} opacity=".2" />
                <circle cx="110" cy="110" r={radius} stroke={item.color} pathLength="100" strokeDasharray={progress + ' ' + (100-progress)} />
              </g>
            })}
          </svg>
          <div><b>{percent.format(totals.progress)}%</b><small>da meta em conta</small></div>
        </div>}
      </div>
      {totals && <dl className="desk-scenarios">{series.map(item => <div key={item.label}>
        <dt><i style={{background:item.color}} />{item.label}</dt><dd>{money(item.value)}</dd>
      </div>)}</dl>}
      <footer><Link href="/meta-w">Ver Meta W <ArrowUpRight size={15} /></Link><Link href="/central">Central comercial <ArrowUpRight size={15} /></Link></footer>
    </section>
  )
}
