import 'server-only'

import { send } from '@vercel/queue'

export type TeamWork = {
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
    idempotencyKey: `${projectId}-${runId}-${step}-${expectedAttempts}${suffix}`,
    retentionSeconds: 7200,
  })
}
