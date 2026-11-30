import { GOAL_DEADLINE, todayInSaoPaulo, type GoalState } from '../meta-w'

export function sumKnown(values: readonly (number | null)[]) {
  const known = values.filter((value): value is number => typeof value === 'number' && Number.isFinite(value))
  return known.length ? known.reduce((sum, value) => sum + value, 0) : null
}

type Snapshot = { revenue: number | null, mrr: number | null, arr: number | null, activeCustomers: number | null,
  estimatedProfit: number | null, lastSyncAt: string | null }

// A collection older than seven days is retained in the product history, not treated as current recurring revenue.
export function financialMeasures(rows: readonly Snapshot[], now = Date.now()) {
  const recent = rows.filter(row => {
    const captured = Date.parse(row.lastSyncAt ?? '')
    return Number.isFinite(captured) && captured <= now && now - captured <= 7 * 86400000
  })
  const monthly = recent.filter(row => row.mrr !== null)
  const annual = recent.filter(row => row.arr !== null || row.mrr !== null)
  const arpaRows = monthly.filter(row => row.activeCustomers !== null && row.activeCustomers > 0)
  const customers = sumKnown(arpaRows.map(row => row.activeCustomers))
  const arpaMrr = sumKnown(arpaRows.map(row => row.mrr))
  const marginRows = rows.filter(row => row.revenue !== null && row.estimatedProfit !== null)
  const marginRevenue = sumKnown(marginRows.map(row => row.revenue))
  const marginProfit = sumKnown(marginRows.map(row => row.estimatedProfit))
  return {
    totalMrr: sumKnown(monthly.map(row => row.mrr)),
    totalArr: sumKnown(annual.map(row => row.arr ?? (row.mrr === null ? null : row.mrr * 12))),
    mrrSources: monthly.length, arrSources: annual.length, arpaSources: arpaRows.length,
    arpu: customers && arpaMrr !== null ? arpaMrr / customers : null,
    margin: marginRevenue && marginRevenue > 0 && marginProfit !== null ? marginProfit / marginRevenue * 100 : null,
    marginSources: marginRows.length,
  }
}

export function meanPayment(cents: number, payments: number) {
  return Number.isSafeInteger(cents) && cents >= 0 && Number.isSafeInteger(payments) && payments > 0
    ? cents / payments / 100 : null
}

const canonical = (slug: string | null) => slug === 'spatial-ai' ? 'eme-spatial' : slug

type CashGroup = { projectId: string | null, receivedCents: number, agreedCents: number, proposalCents: number }
export function cashByProject(state: GoalState, today = todayInSaoPaulo()): CashGroup[] {
  const linked = new Map(state.commercialLeads?.filter(lead => lead.transferred).map(lead => [lead.id, lead.projectId]))
  const groups = new Map<string | null, CashGroup>()
  const group = (sourceId: string | null) => {
    const id = canonical(sourceId)
    let row = groups.get(id)
    if (!row) {row = {projectId:id, receivedCents:0, agreedCents:0, proposalCents:0}; groups.set(id,row)}
    return row
  }
  const entries = new Set<string>()
  for (const entry of state.entries) {
    if (entries.has(entry.id)) continue
    entries.add(entry.id)
    if (entry.date <= today && entry.date <= GOAL_DEADLINE) group(entry.deskProjectId ?? linked.get(entry.id) ?? null).receivedCents += entry.cents
  }
  const opportunities = new Set<string>()
  for (const item of state.opportunities) {
    if (entries.has(item.id) || opportunities.has(item.id) || item.date < today || item.date > GOAL_DEADLINE) continue
    opportunities.add(item.id)
    const row = group(linked.get(item.id) ?? null)
    if (item.stage === 'agreed') row.agreedCents += item.cents
    else row.proposalCents += item.cents
  }
  return [...groups.values()]
}
