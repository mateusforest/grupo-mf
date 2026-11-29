import { ClientesPageClient } from './clientes-page-client'
import { getDashboardCustomers } from '@/lib/mf-control/customers'
import { getAuthenticatedUser } from '@/lib/auth/session'
import { readCentral } from '@/lib/central/server'
import { Prospecting } from '@/components/central/prospecting'

export default async function ClientesPage({ searchParams }: { searchParams: Promise<{ projeto?: string }> }) {
  const [{ customers, products }, user, params] = await Promise.all([getDashboardCustomers(), getAuthenticatedUser(), searchParams])
  const state = user && await readCentral(user.id)

  return <ClientesPageClient customers={customers} products={products}>
    {state && <Prospecting initialProject={params.projeto} projects={state.projects.map(({id,name,archivedDevelopment}) => ({id,name,archivedDevelopment}))} leads={state.leads} />}
  </ClientesPageClient>
}
