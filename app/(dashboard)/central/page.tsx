import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getAuthenticatedUser } from '@/lib/auth/session'
import { readCentral } from '@/lib/central/server'
import { getProjectIntegrations } from '@/lib/mf-control/integrations'
import { CommercialCenter } from '@/components/central/commercial-center'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Central comercial | Grupo MF', robots: { index: false, follow: false } }

export default async function CentralPage({ searchParams }: { searchParams: Promise<{ visao?: string; projeto?: string }> }) {
  const owner = await getAuthenticatedUser()
  if (!owner) notFound()
  const state = await readCentral(owner.id)
  if (!state) notFound()
  const { visao, projeto } = await searchParams
  const reports = await getProjectIntegrations(['eme-select', 'eme-spatial', 'atenda', 'central-de-trading', 'editormf']).catch(() => [])
  const signals = Object.fromEntries(reports.map(p => [p.slug, { health: p.health?.status ?? null,
    received: p.report?.receivedAt ?? null, checked: p.health?.checked_at ?? null }]))
  return <CommercialCenter signals={signals} initial={state} view={visao} initialProject={projeto} />
}
