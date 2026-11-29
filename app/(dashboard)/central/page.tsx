import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getCompanyOwner } from '@/lib/company/server'
import { readCentral } from '@/lib/central/server'
import { CommercialCenter } from '@/components/central/commercial-center'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Central comercial | Grupo MF', robots: { index: false, follow: false } }

export default async function CentralPage({ searchParams }: { searchParams: Promise<{ visao?: string }> }) {
  const owner = await getCompanyOwner()
  if (!owner) notFound()
  const state = await readCentral(owner.id)
  if (!state) notFound()
  const { visao } = await searchParams
  return <CommercialCenter initial={state} view={visao} />
}
