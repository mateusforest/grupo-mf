import { PortalShell } from '@/components/portal-shell'
import { getAuthenticatedUser } from '@/lib/auth/session'
import { canUseCommercialCenter } from '@/lib/company/owner'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const user = await getAuthenticatedUser()
  const showPersonalGoal = canUseCommercialCenter(user?.id)

  return (
    <PortalShell personal={showPersonalGoal} email={user?.email}>
      {children}
    </PortalShell>
  )
}
