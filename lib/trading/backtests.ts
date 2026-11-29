import 'server-only'
import { createSupabaseAdminClient } from '@/lib/supabase/admin'

export const stages = ['backtest_pending', 'backtest_running', 'backtest_done', 'backtest_failed'] as const
export const validId = (id: unknown): id is string => typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)
export const validParams = (source: unknown, interval: unknown) =>
  ['mt5', 'yf'].includes(String(source)) && ['M5', 'M15', 'H1'].includes(String(interval))

export async function backtestStore() {
  const db = createSupabaseAdminClient()
  const { data, error } = await db.from('mf_products').select('id').eq('slug', 'central-de-trading').single()
  if (error) throw error
  return { product: data.id as string, jobs: () => db.from('mf_product_payloads') }
}
