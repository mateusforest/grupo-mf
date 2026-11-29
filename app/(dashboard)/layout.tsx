import { Sidebar } from '@/components/sidebar'
import { Header } from '@/components/header'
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
    <div className="min-h-screen bg-background">
      <Sidebar showPersonalGoal={showPersonalGoal} />
      <div className="lg:pl-60 pl-16">
        <Header userEmail={user?.email ?? null} showPersonalGoal={showPersonalGoal} />
        <main className="p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  )
}
