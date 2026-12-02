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
    const overview = await getDashboardOverview()

    return (
      <div className="min-h-screen bg-background">
        <Sidebar showPersonalGoal={showPersonalGoal} />
        <div className="pl-16 lg:pl-60">
          <Header userEmail={user.email ?? null} showPersonalGoal={showPersonalGoal} />
          <main className="p-4 lg:p-6">

            <OverviewPageClient
              overview={overview}
              {...(showPersonalGoal ? {
                title: 'Hoje',
                subtitle: 'Quanto falta para a meta, com quem falar hoje e o que está quebrado.',
              } : {})}
            >
              {showPersonalGoal && <>
                <Suspense fallback={null}><CommercialDashboardCard ownerId={user.id} /></Suspense>
                <Suspense fallback={<div className="mb-6 h-48 animate-pulse rounded-xl border border-border bg-card" aria-hidden="true" />}>
                  <TodayBoard ownerId={user.id} />
                </Suspense>
                <h2 className="text-lg font-semibold">Números do grupo</h2>
              </>}
            </OverviewPageClient>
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
