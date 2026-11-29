import { notFound } from 'next/navigation'
import { getAuthenticatedUser } from '@/lib/auth/session'
import { canUseTeamApi, canUseCommercialCenter } from '@/lib/company/owner'
import { memberProjects, readCentral } from '@/lib/central/server'
import { CompanyTeam } from '@/components/central/company-team'

export const dynamic = 'force-dynamic'

export default async function TeamPage({ searchParams }: { searchParams: Promise<{ projeto?: string }> }) {
  const user = await getAuthenticatedUser()
  if (!user || !canUseTeamApi(user.id)) notFound()
  const projects = canUseCommercialCenter(user.id) ? (await readCentral(user.id))?.projects ?? [] : await memberProjects(user.id)
  return <CompanyTeam projects={projects} initialProject={(await searchParams).projeto} />
}
