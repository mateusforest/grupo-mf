import 'server-only'

import { send } from '@vercel/queue'

export type TeamWork = {
  accountId?: string
  projectId: string
  runId: string
  step: number
  expectedAttempts: number
  retry: boolean
}

export async function enqueueTeamStep(work: TeamWork, recovery = false) {
  const { projectId, runId, step, expectedAttempts } = work
  const suffix = recovery ? `-recovery-${Math.floor(Date.now() / 120_000)}` : ''
  await send('central-equipe', work, {
    idempotencyKey: `${work.accountId ? work.accountId + '-' : ''}${projectId}-${runId}-${step}-${expectedAttempts}${suffix}`,
    retentionSeconds: 7200,
  })
}
