import { getAuthenticatedUser } from '@/lib/auth/session'
import { canUseCommercialCenter } from '@/lib/company/owner'
import { isSameOrigin } from '@/lib/auth/internal'
import { backtestStore, stages, validId, validParams } from '@/lib/trading/backtests'

export async function GET() {
  if (!canUseCommercialCenter((await getAuthenticatedUser())?.id)) return new Response(null, { status: 403 })
  const { jobs, product } = await backtestStore()
  const { data, error } = await jobs().select('id,status,received_at,payload').eq('product_id', product)
    .in('status', stages).order('received_at', { ascending: false }).limit(20)
  return error ? new Response(null, { status: 503 }) : Response.json(data, { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function POST(request: Request) {
  if (!isSameOrigin(request) || !canUseCommercialCenter((await getAuthenticatedUser())?.id)) return new Response(null, { status: 403 })
  const body = await request.json().catch(() => null)
  if (!validId(body?.id) || !validParams(body.source, body.interval)) return new Response(null, { status: 400 })
  const { product, jobs } = await backtestStore()
  const { error } = await jobs().insert({ product_id: product, id: body.id, status: stages[0],
    payload: { source: body.source, interval: body.interval } })
  if (error && error.code !== '23505') return new Response(null, { status: 503 })
  return Response.json({ id: body.id }, { status: 202 })
}
