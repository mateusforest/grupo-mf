import { GOAL_DEADLINE, GOAL_START, summarize, todayInSaoPaulo, type GoalState } from '@/lib/meta-w'
import { BalanceChart } from './balance-chart'

export function CommercialDashboardCard({ goal, asOf = todayInSaoPaulo() }: { goal: GoalState | null; asOf?:string }) {
  if (!goal) return <section className="terminal-panel"><h2>Evolução do saldo</h2><p>Saldo indisponível no momento.</p></section>
  const end = asOf > GOAL_DEADLINE ? GOAL_DEADLINE : asOf < GOAL_START ? GOAL_START : asOf
  const changes = new Map<string, number>()
  let balance = goal.openingCents
  for (const entry of goal.entries) {
    if (entry.date < GOAL_START) balance += entry.cents
    else changes.set(entry.date, (changes.get(entry.date) ?? 0) + entry.cents)
  }
  const points = []
  for (let timestamp = Date.parse(GOAL_START); timestamp <= Date.parse(end); timestamp += 86400000) {
    const date = new Date(timestamp).toISOString().slice(0,10)
    balance += changes.get(date) ?? 0
    points.push({ date, balance })
  }
  return <BalanceChart points={points} target={goal.targetCents} progress={summarize(goal,asOf).progress} />
}
