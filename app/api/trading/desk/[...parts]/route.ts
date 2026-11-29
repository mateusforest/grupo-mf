import { canUseCommercialCenter } from '@/lib/company/owner'
import { getAuthenticatedUser } from '@/lib/auth/session'
import { isSameOrigin } from '@/lib/auth/internal'
import { stationCall } from '@/lib/trading/bridge'
import { permitted, screens } from '@/lib/trading/desk-policy.mjs'

export const maxDuration = 45
type Context = { params: Promise<{ parts: string[] }> }
async function handle(request: Request, context: Context) {
  if (!canUseCommercialCenter((await getAuthenticatedUser())?.id)) return new Response(null, { status: 403 })
  if (request.method !== 'GET' && !isSameOrigin(request)) return new Response(null, { status: 403 })
  const { parts: [kind, ...rest] } = await context.params
  const view = kind === 'view' && request.method === 'GET' && rest.length <= 1 && screens.has(rest[0] || 'inicio')
  let path: string, body
  if (view) path = rest[0] === 'painel' ? 'desk:placar' : 'desk:view'
  else {
    path = '/api/' + rest.join('/') + new URL(request.url).search
    if (request.method === 'POST') {
      const raw = await request.text()
      if (raw.length > 2048) return new Response(null, {status:413})
      try { body = raw ? JSON.parse(raw) : null } catch { return new Response(null, {status:400}) }
    }
    if (kind !== 'data' || !permitted(request.method, path, body)) return Response.json({ detail: 'Este comando está disponível apenas na estação.' }, { status: 403 })
  }
  const tic = Date.now()
  try {
    const result = await stationCall(request.method, path, body)
    const headers = new Headers({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
      'X-MF-Roundtrip': String(Date.now() - tic), 'Content-Type': 'application/json; charset=utf-8' })
    if (view && result.status === 200) {
      headers.set('Content-Type', 'text/html; charset=utf-8')
      headers.set('Content-Security-Policy', "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data: blob:; font-src 'self' data:; frame-ancestors 'self'; base-uri 'none'; form-action 'none'")
    } else if (path.startsWith('/api/conta-real/exportar.csv')) {
      headers.set('Content-Type', 'text/csv; charset=utf-8')
      headers.set('Content-Disposition', 'attachment; filename="operacoes.csv"')
    }
    return new Response(result.text, {status:result.status, headers})
  } catch {
    if (view) return new Response('<html lang="pt-BR"><p>Estação sem resposta. Confira a conexão e atualize a mesa.</p></html>', {status:503, headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})
    return Response.json({detail:'A estação não respondeu. Consulte o histórico antes de repetir um comando.'},{status:503})
  }
}
export { handle as GET, handle as POST }
