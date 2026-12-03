import 'server-only'
import { featuredIds } from '@/lib/central/portfolio'
import { enqueueTeamStep } from '@/lib/central/team-queue'
import { listTeamRuns } from '@/lib/central/team-store'
import { canUseCommercialCenter, canUseTeamApi } from './owner'

// The queue normally hands work straight to the next agent. Recover an unpublished
// handoff without retrying any provider call that may already have incurred cost.
export async function recoverDirectorOperations(accountId: string) {
  if (!canUseCommercialCenter(accountId) || !canUseTeamApi(accountId)) return
  // Inclui frentes que já saíram da vitrine, para não deixar rodada antiga presa.
  for (const projectId of new Set([...featuredIds, 'ventra-mini', 'editormf', 'central-de-trading'])) {
    const runs = await listTeamRuns(accountId, projectId, 0, 5)
    for (const run of runs) {
      if (run.coordinator !== 'dot' || run.status !== 'pending') continue
      if (Date.now() - Date.parse(run.updatedAt) < 120_000) continue
      const step = run.steps.find(item => item.status !== 'completed')
      if (step?.status === 'pending') {
        await enqueueTeamStep({ accountId, projectId, runId: run.id, step: step.index, expectedAttempts: step.attempts, retry: false }, true)
      }
    }
  }
}
