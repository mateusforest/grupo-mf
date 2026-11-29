import { handleCallback } from '@vercel/queue'
import { gatewayCredential } from '@/lib/central/providers'
import type { TeamWork } from '@/lib/central/team-queue'
import { processTeamWork } from '@/lib/central/team-worker'
import { requireEnvValue } from '@/lib/env'

export const runtime = 'nodejs'
export const maxDuration = 240

export function POST(request: Request) {
  return handleCallback<TeamWork>(async (work, metadata) => {
    if (metadata.topicName !== 'central-equipe') return
    await processTeamWork(requireEnvValue('MF_COMPANY_OWNER_ID'), work, gatewayCredential(request))
  }, {
    visibilityTimeoutSeconds: 240,
    retry: (_error, metadata) => ({ afterSeconds: Math.min(15 * metadata.deliveryCount, 180) }),
  })(request)
}
