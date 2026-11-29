import { isSameOrigin } from '@/lib/auth/internal'
import { getAuthenticatedUser } from '@/lib/auth/session'
import { ProviderError } from '@/lib/central/providers'
import { readCentral, memberProjects, updateCentral } from '@/lib/central/server'
import { enqueueTeamStep } from '@/lib/central/team-queue'
import { teamAvailability } from '@/lib/central/team-runtime'
import { approveTeamDelivery, createTeamRun, getTeamRun, listTeamRuns, TeamStoreError } from '@/lib/central/team-store'
import { canUseTeamApi, canUseCommercialCenter, isCompanyOwnerId } from '@/lib/company/owner'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store', Vary: 'Cookie' } })
}
function failure(error: unknown) {
  if (error instanceof TeamStoreError || error instanceof ProviderError) return json({ error: error.message }, error.status)
  return json({ error: 'Não foi possível consultar a equipe. Atualize o histórico e tente novamente.' }, 503)
}
async function owner() {
  const user = await getAuthenticatedUser({ throwOnUnavailable: true })
  if (!user) throw new TeamStoreError(401, 'Entre no portal para acessar a equipe.')
  if (!canUseTeamApi(user.id)) throw new TeamStoreError(403, 'Acesso reservado ao titular.')
  return user.id
}

export async function GET(request: Request) {
  try {
    const id = await owner()
    const params = new URL(request.url).searchParams
    const [runs, actors] = await Promise.all([
      listTeamRuns(id, params.get('projectId') ?? '', Number(params.get('offset') ?? '0')),
      teamAvailability(id, null),
    ])
    const availability = Object.fromEntries(actors.map(actor => [actor.actor, {
      ready: actor.configured, reason: actor.reason || actor.route, model: actor.model,
    }]))
    return json({ runs, availability })
  } catch (error) { return failure(error) }
}

export async function POST(request: Request) {
  try {
    const id = await owner()
    if (!isSameOrigin(request)) return json({ error: 'Origem inválida.' }, 403)
    const raw = await request.text()
    if (raw.length > 12_000) return json({ error: 'O pedido excede o tamanho permitido.' }, 413)
    let body
    try { body = JSON.parse(raw) } catch { return json({ error: 'Pedido inválido.' }, 400) }
    if (body?.action === 'approveDelivery') {
      if (!canUseCommercialCenter(id)) return json({ error: 'Aprovação indisponível para esta conta.' }, 403)
      return json({ run: await approveTeamDelivery(id, body.projectId, body.runId) })
    }
    if (body?.approveUsage !== true) return json({ error: 'Autorize o uso dos serviços para esta rodada.' }, 400)
    const { action, projectId, runId, expectedStep, expectedAttempts } = body
    if (!['start', 'resume'].includes(action)) return json({ error: 'Escolha iniciar ou retomar a rodada.' }, 400)

    let run = await getTeamRun(id, projectId, runId)
    if (run && run.protocol !== 'api') return json({ error: 'Rodada arquivada. Use o objetivo em uma nova rodada por API.' }, 409)
    const isStart = action === 'start'
    const coordinator = body.coordinator === 'dot' ? 'dot' : undefined
    if (coordinator && (!isStart || body.operation !== true)) return json({ error: 'Tarefa do diretor inválida.' }, 400)
    if (body.operation === true && (!isStart || !canUseCommercialCenter(id))) return json({ error: 'Operação indisponível para esta conta.' }, 403)
    if (isStart) {
      if (typeof body.goal !== 'string' || !body.goal.trim() || body.goal.trim().length > 2000) {
        return json({ error: 'Informe um objetivo de até 2.000 caracteres.' }, 400)
      }
      if (run && (run.goal !== body.goal.trim() || run.coordinator !== coordinator)) return json({ error: 'Esta rodada pertence a outra tarefa.' }, 409)
      if (run && run.steps[0].status !== 'pending') return json({ run })
    } else if (!run) return json({ error: 'Rodada não encontrada.' }, 404)

    const step = run?.steps.find(item => item.status !== 'completed')
    const recoverPending = Boolean(step?.status === 'pending' && run && Date.now() - Date.parse(run.updatedAt) >= 120_000)
    if (!isStart && (!step || step.index !== expectedStep || step.attempts !== expectedAttempts ||
      !(step.status === 'failed' || step.status === 'interrupted' || recoverPending))) {
      return json({ error: 'A etapa mudou. Atualize o histórico antes de retomar.' }, 409)
    }

    const actors = await teamAvailability(id, null)
    const remaining = ['claude', 'codex'].slice(step?.index ?? 0)
    const missing = actors.filter(actor => remaining.includes(actor.actor) && !actor.configured)
    if (missing.length) return json({ error: missing.map(actor => actor.reason || `Configure ${actor.actor} no cofre.`).join(' ') }, 409)
    if (!run) {
      const central = canUseCommercialCenter(id) ? await readCentral(id) : null
      const projects = central?.projects ?? (canUseCommercialCenter(id) ? [] : await memberProjects(id))
      const project = projects.find(item => item.id === projectId)
      if (!project) return json({ error: 'Projeto não encontrado na central.' }, 404)
      if (body.operation === true && !central?.operations?.[project.id]) {
        await updateCentral(id, { action: 'startOperation', projectId: project.id })
      }
      const desk = project.kind === 'trading' ? central?.tradeDesks[project.id] : undefined
      run = await createTeamRun(id, desk ? { ...project, desk } : project, body.goal, runId, coordinator)
    }

    const target = run.steps[isStart ? 0 : expectedStep]
    if (isStart && target.status !== 'pending') return json({ run })
    try {
      await enqueueTeamStep({ ...(isCompanyOwnerId(id) ? {} : { accountId: id }), projectId, runId: run.id, step: target.index, expectedAttempts: target.attempts,
        retry: !isStart && target.status !== 'pending' }, !isStart && recoverPending)
    } catch {
      return json({ error: 'A rodada está salva. Atualize o histórico. Se continuar aguardando por dois minutos, use Retomar.' }, 503)
    }
    return json({ run }, 202)
  } catch (error) { return failure(error) }
}
