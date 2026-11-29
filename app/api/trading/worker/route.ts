import { createHash } from 'node:crypto'
import { matchesSecret } from '@/lib/auth/internal'
import { backtestStore, stages, validId } from '@/lib/trading/backtests'
import type { BacktestResult } from '@/lib/trading/types'

function authenticated(request: Request) {
  const token = /^Bearer ([A-Za-z0-9+/=]{44})$/.exec(request.headers.get('authorization') ?? '')?.[1]
  const digest = JSON.parse(process.env.MF_LOCAL_REPORT_DIGESTS ?? '{}')['central-de-trading']
  return token && matchesSecret(createHash('sha256').update(token).digest('hex'), digest)
}

function validResult(result: BacktestResult | undefined) {
  const date = (s: unknown) => typeof s === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(s)
  return result && date(result.start) && date(result.end) && result.start <= result.end &&
    /^\d{8}-\d{6}-[a-f0-9]{4}$/.test(result.session) &&
    Array.isArray(result.strategies) && result.strategies.length > 0 && result.strategies.length <= 4 &&
    result.strategies.every(s => s && typeof s.name === 'string' && s.name.length <= 60 &&
      Number.isSafeInteger(s.trades) && s.trades >= 0 && typeof s.passed === 'boolean' &&
      [s.net, s.factor, s.drawdown, s.winRate].every(n => n === null || Number.isFinite(n)))
}

// A single station owns this queue. A running job is returned again after a
// restart so the station can reconcile its tagged session before starting one.
export async function POST(request: Request) {
  if (!authenticated(request)) return new Response(null, { status: 401 })
  const raw = await request.text()
  if (raw.length > 8000) return new Response(null, { status: 413 })
  let body
  try { body = JSON.parse(raw) } catch { return new Response(null, { status: 400 }) }
  const { product, jobs } = await backtestStore()
  if (body?.action === 'take') {
    const next = await jobs().select('id,status,payload,received_at').eq('product_id', product)
      .in('status', [stages[0], stages[1]]).order('received_at').limit(1).maybeSingle()
    if (next.error) return new Response(null, { status: 503 })
    const job = next.data
    if (!job) return new Response(null, { status: 204 })
    if (job.status === stages[0]) {
      const claimed = await jobs().update({ status: stages[1] }).eq('id', job.id).eq('product_id', product)
        .eq('status', stages[0]).select('id').maybeSingle()
      if (claimed.error) return new Response(null, { status: 503 })
      if (!claimed.data) return new Response(null, { status: 204 })
    }
    return Response.json({ id: job.id, source: job.payload.source, interval: job.payload.interval })
  }
  if (!validId(body?.id) || !['complete', 'fail'].includes(body.action) ||
      (body.action === 'complete' && !validResult(body.result))) return new Response(null, { status: 400 })
  const current = await jobs().select('payload,status').eq('product_id', product).eq('id', body.id)
    .in('status', stages).maybeSingle()
  if (current.error) return new Response(null, { status: 503 })
  if (!current.data) return new Response(null, { status: 404 })
  if (current.data.status !== stages[1]) return new Response(null, { status: 409 })
  const complete = body.action === 'complete'
  const details = complete ? { result: body.result } : { message: 'A estação não conseguiu concluir o teste. Confira a fonte de dados e tente novamente.' }
  const updated = await jobs().update({ status: complete ? stages[2] : stages[3], processed_at: new Date().toISOString(),
    payload: { ...current.data.payload, ...details } }).eq('product_id', product).eq('id', body.id).eq('status', stages[1])
  return new Response(null, { status: updated.error ? 503 : 204 })
}
