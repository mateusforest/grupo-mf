import { Suspense } from 'react'
import { FounderSection } from '@/components/landing/founder-section'
import { HeroSection } from '@/components/landing/hero-section'
import { JoinSection } from '@/components/landing/join-section'
import { LabsSection } from '@/components/landing/labs-section'
import { OverviewPageClient } from '@/components/overview-page-client'
import { ProductsSection } from '@/components/landing/products-section'
import { PartnerProjectSection } from '@/components/landing/partner-project-section'
import { PortalShell } from '@/components/portal-shell'
import { EditorialPage } from '@/components/landing/editorial-page'
import { TodayBoard } from '@/components/today/today-board'
import { getAuthenticatedUser } from '@/lib/auth/session'
import { canUseCommercialCenter } from '@/lib/company/owner'
import { getDashboardOverview } from '@/lib/mf-control/overview'

export default async function HomePage() {
  const user = await getAuthenticatedUser()

  if (user) {
    const showPersonalGoal = canUseCommercialCenter(user.id)
    return (
      <PortalShell personal={showPersonalGoal} email={user?.email}>
        {showPersonalGoal ? (
          <div className="mf-workspace terminal-workspace">
            <header className="desk-heading">
              <div><h1>Mesa de operação</h1><p>Carteira, caixa e decisões do dia.</p></div>
              <time>{new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Sao_Paulo' }).format(new Date())}</time>
            </header>
            <Suspense fallback={<div className="h-64 animate-pulse rounded-xl border border-border bg-card" aria-hidden="true" />}>
              <TodayBoard ownerId={user.id} />
            </Suspense>
          </div>
        ) : (
          <OverviewPageClient overview={await getDashboardOverview()} />
        )}
      </PortalShell>
    )
  }

  return (
    <EditorialPage>
      <HeroSection />
      <ProductsSection />
      <LabsSection />
      <PartnerProjectSection />
      <FounderSection />
      <JoinSection />
    </EditorialPage>
  )
}
