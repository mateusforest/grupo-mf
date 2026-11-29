import { createHash } from 'node:crypto'
import { matchesSecret } from '@/lib/auth/internal'
import { createSupabaseAdminClient } from '@/lib/supabase/admin'
import { LOCAL_METRICS } from '@/lib/mf-control/integrations-config'

export async function POST(request: Request, context: { params: Promise<{ product: string }> }) {
  const { product } = await context.params
  if (product !== 'editormf' && product !== 'central-de-trading') return new Response(null, { status: 404 })
  const token = /^Bearer ([A-Za-z0-9+/=]{44})$/.exec(request.headers.get('authorization') ?? '')?.[1]
  const digests = JSON.parse(process.env.MF_LOCAL_REPORT_DIGESTS ?? '{}')
  if (!token || !matchesSecret(createHash('sha256').update(token).digest('hex'), digests[product])) {
    return new Response(null, { status: 401 })
  }
  const raw = await request.text()
  if (raw.length > 3000) return new Response(null, { status: 413 })
  const body = await Promise.resolve().then(() => JSON.parse(raw)).catch(() => null)
  const metrics = body?.metrics
  const online = body?.online
  if (typeof online !== 'boolean' || !metrics || typeof metrics !== 'object' || Array.isArray(metrics) ||
      !Number.isSafeInteger(body.latencyMs) || body.latencyMs < 0 ||
      (online ? !Object.keys(metrics).length : Object.keys(metrics).length > 0) ||
      Object.entries(metrics).some(([key, n]) => !Object.hasOwn(LOCAL_METRICS[product], key) ||
        typeof n !== 'number' || !Number.isSafeInteger(n) || n < 0)) return new Response(null, { status: 400 })
  const db = createSupabaseAdminClient()
  const found = await db.from('mf_products').select('id').eq('slug', product).single()
  if (!found.data) return new Response(null, { status: found.error?.code === 'PGRST116' ? 404 : 503 })
  const now = new Date().toISOString()
  if (online) {
    const result = await db.from('mf_product_payloads').insert({ product_id: found.data.id, status: 'telemetry',
      processed_at: now, payload: { version: 1, source: 'Estação local · API', capturedAt: now, metrics } })
    if (result.error) return new Response(null, { status: 503 })
  }
  const health = await db.from('mf_system_health').insert({ product_id: found.data.id, service: 'api',
    status: online ? 'online' : 'offline', latency_ms: body.latencyMs, checked_at: now,
    message: online ? 'Coleta local concluída.' : 'A estação não conseguiu consultar a API do aplicativo.' })
  return new Response(null, { status: health.error ? 503 : 204 })
}
