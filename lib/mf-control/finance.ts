import 'server-only'
import { dashboardCatalog } from '@/lib/central/portfolio'

import { createSupabaseAdminClient } from '@/lib/supabase/admin'
import { isSupabaseConfigured } from '@/lib/supabase/config'

interface ProductRow {
  id: string
  slug: string
  name: string
  description: string | null
  status: string
}

interface SnapshotRow {
  product_id: string
  total_revenue: number | null
  mrr: number | null
  arr: number | null
  active_customers: number | null
  ai_cost: number | null
  estimated_profit: number | null
  captured_at: string
}

export interface FinanceProductRow {
  id: string
  slug: string
  name: string
  status: string
  revenue: number | null
  mrr: number | null
  arr: number | null
  activeCustomers: number | null
  aiCost: number | null
  estimatedProfit: number | null
  lastSyncAt: string | null
  hasSnapshot: boolean
}

export interface FinanceMonthlyPoint {
  month: string
  revenue: number
}

export interface FinanceDashboardData {
  totalRevenue: number | null
  netRevenue: number | null
  margin: number | null
  estimatedProfit: number | null
  totalMrr: number | null
  totalArr: number | null
  arpu: number | null
  totalAiCost: number | null
  products: FinanceProductRow[]
  monthlyRevenue: FinanceMonthlyPoint[]
  hasAnySnapshot: boolean
}

const saoPauloMonth = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit',
})
const monthLabel = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo', month: 'short', year: '2-digit',
})

function buildMonthlyRevenue(snapshots: SnapshotRow[]): FinanceMonthlyPoint[] {
  const months = new Map<string, { label: string; latest: Map<string, SnapshotRow> }>()
  for (const snapshot of snapshots) {
    const date = new Date(snapshot.captured_at)
    const parts = saoPauloMonth.formatToParts(date)
    const year = parts.find(part => part.type === 'year')!.value
    const month = parts.find(part => part.type === 'month')!.value
    const key = year + '-' + month
    const bucket = months.get(key) ?? { label: monthLabel.format(date), latest: new Map<string, SnapshotRow>() }
    // The query supplies newest records first. Each product contributes once per month.
    if (!bucket.latest.has(snapshot.product_id)) bucket.latest.set(snapshot.product_id, snapshot)
    months.set(key, bucket)
  }

  return [...months.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .flatMap(([, bucket]) => {
      const revenue = sumReported([...bucket.latest.values()].map(snapshot => snapshot.total_revenue))
      return revenue === null ? [] : [{ month: bucket.label, revenue }]
    })
    .slice(-12)
}

function sumReported(values: (number | null)[]): number | null {
  const reported = values.filter((value): value is number => value !== null)
  return reported.length ? reported.reduce((total, value) => total + value, 0) : null
}

export async function getFinanceDashboardData(): Promise<FinanceDashboardData> {
  if (!isSupabaseConfigured()) {
    return {
      totalRevenue: null,
      netRevenue: null,
      margin: null,
      estimatedProfit: null,
      totalMrr: null,
      totalArr: null,
      arpu: null,
      totalAiCost: null,
      products: [],
      monthlyRevenue: [],
      hasAnySnapshot: false,
    }
  }

  const supabase = createSupabaseAdminClient()

  const [productsResult, snapshotsResult] = await Promise.all([
    supabase.from('mf_products').select('id, slug, name, description, status').order('name'),
    supabase
      .from('mf_metric_snapshots')
      .select('product_id, total_revenue, mrr, arr, active_customers, ai_cost, estimated_profit, captured_at')
      .order('captured_at', { ascending: false })
      .limit(500),
  ])

  if (productsResult.error) throw productsResult.error
  if (snapshotsResult.error) throw snapshotsResult.error

  const productRows = dashboardCatalog((productsResult.data ?? []) as ProductRow[])
  const productIds = new Set(productRows.map(product => product.id))
  const snapshotRows = ((snapshotsResult.data ?? []) as SnapshotRow[])
    .filter(snapshot => productIds.has(snapshot.product_id))

  const latestSnapshotByProduct = new Map<string, SnapshotRow>()

  snapshotRows.forEach((snapshot) => {
    if (!latestSnapshotByProduct.has(snapshot.product_id)) {
      latestSnapshotByProduct.set(snapshot.product_id, snapshot)
    }
  })

  const products = productRows.map((product) => {
    const latest = latestSnapshotByProduct.get(product.id)

    return {
      id: product.id,
      slug: product.slug,
      name: product.name,
      status: product.status,
      revenue: latest?.total_revenue ?? null,
      mrr: latest?.mrr ?? null,
      arr: latest?.arr ?? null,
      activeCustomers: latest?.active_customers ?? null,
      aiCost: latest?.ai_cost ?? null,
      estimatedProfit: latest?.estimated_profit ?? null,
      lastSyncAt: latest?.captured_at ?? null,
      hasSnapshot: Boolean(latest),
    }
  })

  const marginProducts = products.filter(p => p.revenue !== null && p.estimatedProfit !== null)
  const arpuProducts = products.filter(p => p.mrr !== null && p.activeCustomers !== null)
  const marginRevenue = sumReported(marginProducts.map(p => p.revenue))
  const marginProfit = sumReported(marginProducts.map(p => p.estimatedProfit))
  const recurringRevenue = sumReported(arpuProducts.map(p => p.mrr))
  const customers = sumReported(arpuProducts.map(p => p.activeCustomers))

  return {
    totalRevenue: sumReported(products.map(p => p.revenue)),
    netRevenue: null,
    margin: marginRevenue !== null && marginRevenue > 0 && marginProfit !== null
      ? Number((marginProfit / marginRevenue * 100).toFixed(1)) : null,
    estimatedProfit: sumReported(products.map(p => p.estimatedProfit)),
    totalMrr: sumReported(products.map(p => p.mrr)),
    totalArr: sumReported(products.map(p => p.arr)),
    arpu: customers !== null && customers > 0 && recurringRevenue !== null
      ? Number((recurringRevenue / customers).toFixed(2)) : null,
    totalAiCost: sumReported(products.map(p => p.aiCost)),
    products,
    monthlyRevenue: buildMonthlyRevenue(snapshotRows),
    hasAnySnapshot: products.some(p => p.hasSnapshot),
  }
}
