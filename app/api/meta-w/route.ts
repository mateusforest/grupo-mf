import { isSameOrigin } from '@/lib/auth/internal'
import { getAuthenticatedUser } from '@/lib/auth/session'
import { financialView, GoalCommandError, readPersonalGoal, updatePersonalGoal } from '@/lib/meta-w-server'

export const dynamic = 'force-dynamic'

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

function failure(error: unknown) {
  if (error instanceof GoalCommandError) return json({ error: error.message }, error.status)
  return json({ error: 'Não foi possível conectar ao portal. Tente novamente.' }, 503)
}

const unauthorized = () => json({ error: 'Entre no portal para acompanhar a meta.' }, 401)
const missing = () => json({ error: 'Esta conta não tem uma meta cadastrada.' }, 404)

export async function GET() {
  try {
    const user = await getAuthenticatedUser({ throwOnUnavailable: true })
    if (!user) return unauthorized()
    const state = await readPersonalGoal(user.id)
    return state ? json({ state: financialView(state) }) : missing()
  } catch (error) {
    return failure(error)
  }
}

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUser({ throwOnUnavailable: true })
    if (!user) return unauthorized()
    if (!isSameOrigin(request)) return json({ error: 'Origem inválida.' }, 403)

    const raw = await request.text()
    if (raw.length > 16384) return json({ error: 'O lançamento excede o tamanho permitido.' }, 413)
    let command: unknown
    try {
      command = JSON.parse(raw)
    } catch {
      return json({ error: 'O lançamento precisa ser um JSON válido.' }, 400)
    }

    const state = await updatePersonalGoal(user.id, command)
    return state ? json({ state: financialView(state) }) : missing()
  } catch (error) {
    return failure(error)
  }
}
