import { Suspense } from 'react'
import { CommercialDashboardCard } from '@/components/central/dashboard-card'
import { EcosystemSection } from '@/components/landing/ecosystem-section'
import { FounderSection } from '@/components/landing/founder-section'
import { Header } from '@/components/header'
import { HeroSection } from '@/components/landing/hero-section'
import { JoinSection } from '@/components/landing/join-section'
import { LabsSection } from '@/components/landing/labs-section'
import { OverviewPageClient } from '@/components/overview-page-client'
import { ProductsSection } from '@/components/landing/products-section'
import { PartnerProjectSection } from '@/components/landing/partner-project-section'
import { Sidebar } from '@/components/sidebar'
import { SiteFooter } from '@/components/landing/site-footer'
import { SiteHeader } from '@/components/landing/site-header'
import { SubmitProjectSection } from '@/components/landing/submit-project-section'
import { TodayBoard } from '@/components/today/today-board'
import { getAuthenticatedUser } from '@/lib/auth/session'
import { canUseCommercialCenter } from '@/lib/company/owner'
import { getDashboardOverview } from '@/lib/mf-control/overview'

export default async function HomePage() {
  const user = await getAuthenticatedUser()

  if (user) {
    const showPersonalGoal = canUseCommercialCenter(user.id)
    return (
      <div className="min-h-screen bg-background">
        <Sidebar showPersonalGoal={showPersonalGoal} />
        <div className="pl-16 lg:pl-60">
          <Header userEmail={user.email ?? null} showPersonalGoal={showPersonalGoal} />
          <main className="p-4 lg:p-6">
            {showPersonalGoal ? (
              <div className="mf-workspace">
                <div>
                  <h1 className="mf-workspace-title">Hoje</h1>
                  <p className="mt-1 text-muted-foreground">Quanto falta para a meta, com quem falar e o que está quebrado.</p>
                </div>
                <Suspense fallback={null}><CommercialDashboardCard ownerId={user.id} /></Suspense>
                <Suspense fallback={<div className="h-64 animate-pulse rounded-xl border border-border bg-card" aria-hidden="true" />}>
                  <TodayBoard ownerId={user.id} />
                </Suspense>
              </div>
            ) : (
              <OverviewPageClient overview={await getDashboardOverview()} />
            )}
          </main>
        </div>
      </div>
    )
  }

  return (
    <div className="mf-public min-h-screen font-sans">
      <SiteHeader />
      <main id="conteudo">
        <HeroSection />
        <ProductsSection />
        <PartnerProjectSection />
        <LabsSection />
        <EcosystemSection />
        <FounderSection />
        <SubmitProjectSection />
        <JoinSection />
      </main>
      <SiteFooter />
    </div>
  )
}
