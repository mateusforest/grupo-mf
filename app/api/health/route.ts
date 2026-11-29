import { apiSuccess } from '@/lib/api-response'
import { createSupabaseAdminClient } from '@/lib/supabase/admin'
import { getSupabasePublicConfig, isSupabaseConfigured } from '@/lib/supabase/config'

const headers = { 'Cache-Control': 'no-store' }

export async function GET() {
  const config = getSupabasePublicConfig()
  if (!config || !isSupabaseConfigured()) {
    return apiSuccess({ status: 'degraded', app: 'ok', supabaseConfigured: false,
      database: 'not_configured', authentication: 'not_configured', timestamp: new Date().toISOString() }, { headers })
  }

  const [query, auth] = await Promise.allSettled([
    createSupabaseAdminClient().from('mf_products').select('id').limit(1).abortSignal(AbortSignal.timeout(8000)),
    fetch(config.url.replace(/\/+$/, '') + '/auth/v1/health', {
      headers: { apikey: config.anonKey }, redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(8000),
    }).then(async r => r.ok && (await r.json()).name === 'GoTrue'),
  ])
  const database = query.status === 'fulfilled' && !query.value.error ? 'ok' : 'error'
  const authentication = auth.status === 'fulfilled' && auth.value ? 'ok' : 'error'
  const healthy = database === 'ok' && authentication === 'ok'
  const data = { status: healthy ? 'ok' : 'degraded', app: 'ok', supabaseConfigured: true,
    database, authentication, timestamp: new Date().toISOString() }
  if (healthy) return apiSuccess(data, { headers })
  return Response.json({ ok: false, error: { code: 'HEALTHCHECK_FAILED', message: 'Um serviço do Supabase está indisponível.' }, data }, { status: 503, headers })
}
