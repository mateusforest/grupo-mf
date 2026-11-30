import 'server-only'
import { canonicalPortfolioId, dashboardCatalog, financialPriorityIds } from '@/lib/central/portfolio'
import { financialMeasures, sumKnown } from './finance-measures'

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

export interface FinanceDashboardData extends ReturnType<typeof financialMeasures> {
  totalRevenue: number | null
  netRevenue: number | null
  estimatedProfit: number | null
  totalAiCost: number | null
  products: FinanceProductRow[]
}

export async function getFinanceDashboardData(): Promise<FinanceDashboardData> {
  if (!isSupabaseConfigured()) {
    return {
      ...financialMeasures([]),
      totalRevenue: null,
      netRevenue: null,
      estimatedProfit: null,
      totalAiCost: null,
      products: [],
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
  const snapshotRows = (snapshotsResult.data ?? []) as SnapshotRow[]

  const latestSnapshotByProduct = new Map<string, SnapshotRow>()

  snapshotRows.forEach((snapshot) => {
    if (!latestSnapshotByProduct.has(snapshot.product_id)) {
      latestSnapshotByProduct.set(snapshot.product_id, snapshot)
    }
  })

  const products = productRows.filter(product => canonicalPortfolioId(product.slug) === product.slug).map((product) => {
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

  return {
    ...financialMeasures(products.filter(product => (financialPriorityIds as readonly string[]).includes(product.slug))),
    totalRevenue: sumKnown(products.map(product => product.revenue)),
    netRevenue: null,
    estimatedProfit: sumKnown(products.map(product => product.estimatedProfit)),
    totalAiCost: sumKnown(products.map(product => product.aiCost)),
    products,
  }
}
