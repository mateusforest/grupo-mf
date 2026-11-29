import { isSameOrigin } from '@/lib/auth/internal'
import { getAuthenticatedUser } from '@/lib/auth/session'
import { readCentral, updateCentral } from '@/lib/central/server'
import { canUseCommercialCenter } from '@/lib/company/owner'
import { GoalCommandError } from '@/lib/meta-w-server'

export const dynamic = 'force-dynamic'

function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

async function central(request?: Request) {
  try {
    const user = await getAuthenticatedUser({ throwOnUnavailable: true })
    if (!user) return reply({ error: 'Entre no portal para abrir a central.' }, 401)
    if (!canUseCommercialCenter(user.id)) return reply({ error: 'Central indisponível para esta conta.' }, 404)
    if (request && !isSameOrigin(request)) return reply({ error: 'Origem inválida.' }, 403)
    let command: unknown
    if (request) {
      const body = await request.text()
      if (body.length > 16384) return reply({ error: 'A alteração excede o tamanho permitido.' }, 413)
      try { command = JSON.parse(body) }
      catch { return reply({ error: 'Envie uma alteração em JSON válido.' }, 400) }
    }
    const state = request ? await updateCentral(user.id, command) : await readCentral(user.id)
    return state ? reply({ state }) : reply({ error: 'Meta ainda não configurada para esta conta.' }, 404)
  } catch (error) {
    if (error instanceof GoalCommandError) return reply({ error: error.message }, error.status)
    return reply({ error: 'Não foi possível carregar a central. Tente novamente.' }, 503)
  }
}

export function GET() { return central() }
export function POST(request: Request) { return central(request) }
