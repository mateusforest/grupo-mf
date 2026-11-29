import 'server-only'
import { readCentral, updateCentral } from '@/lib/central/server'
import { createTeamRun, getTeamRun } from '@/lib/central/team-store'
import { enqueueTeamStep } from '@/lib/central/team-queue'
import { teamAvailability } from '@/lib/central/team-runtime'
import { canUseTeamApi } from './owner'

// Fixed identity for the single EME Select round requested for this hub login.
// The encrypted run manifest and step claims are shared across tabs and devices.
const runId = 'ac6a0e7e-b027-47d2-9829-8c93f1502447'
const projectId = 'eme-select'
const goal = [
  'Prepare uma abordagem de implantação digital para uma imobiliária, usando a ficha do EME Select e sua próxima ação para a meta de 25/12/2026.',
  'Use o caso de parceria https://www.groupmf.com.br/projetos/eme-select e o catálogo https://www.emeselect.com/.',
  'Claude deve redigir a mensagem com convite para demonstração. Codex deve revisar o texto de Claude, conferir a atribuição da parceria e entregar a versão final com uma pergunta de qualificação. Deixe a entrega para aprovação no painel.',
].join(' ')

export async function dispatchEmeAfterLogin(user: { id: string; email?: string }) {
  if (user.id !== process.env.MF_CENTRAL_HUB_ID || user.email?.toLowerCase() !== 'hub@groupmf.com.br') return null
  const panel = '/diretor?projeto=eme-select'
  if (!canUseTeamApi(user.id)) return panel + '&entrada=equipe#operacao'
  try {
    let run = await getTeamRun(user.id, projectId, runId)
    if (!run) {
      const actors = await teamAvailability(user.id, null)
      if (actors.some(actor => !actor.configured)) return panel + '&entrada=cofre#operacao'
      const central = await readCentral(user.id)
      const project = central?.projects.find(item => item.id === projectId)
      if (!project || !central) return panel + '&entrada=ficha#operacao'
      if (!central.operations[projectId]) await updateCentral(user.id, { action: 'startOperation', projectId })
      run = await createTeamRun(user.id, project, goal, runId, 'dot')
    }
    if (run.approval) return null
    const pending = run.steps.find(step => step.status !== 'completed')
    if (pending?.status === 'pending') {
      await enqueueTeamStep({ accountId: user.id, projectId, runId, step: pending.index, expectedAttempts: pending.attempts, retry: false })
    }
    return panel + '#equipe'
  } catch {
    // A provider or storage outage must not invalidate a successful login.
    return panel + '&entrada=indisponivel#operacao'
  }
}
