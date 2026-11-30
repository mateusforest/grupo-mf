import { ClientesPageClient } from './clientes-page-client'
import { getDashboardCustomers } from '@/lib/mf-control/customers'
import { getAuthenticatedUser } from '@/lib/auth/session'
import { readCentral } from '@/lib/central/server'
import { Prospecting } from '@/components/central/prospecting'
import { emeselectCaptureLink } from '@/lib/central/capture'

export default async function ClientesPage({ searchParams }: { searchParams: Promise<{ projeto?: string }> }) {
  const [{ customers, products }, user, params] = await Promise.all([getDashboardCustomers(), getAuthenticatedUser(), searchParams])
  const state = user && await readCentral(user.id).catch(() => undefined)

  return <ClientesPageClient customers={customers} products={products}>
    {state === undefined && <p role="status">Não foi possível carregar os contatos comerciais nesta consulta.</p>}
    {state && user && <Prospecting initialProject={params.projeto} projects={state.projects.map(({id,name,archivedDevelopment}) => ({id,name,archivedDevelopment}))}
      leads={state.leads} captureLink={state.projects.some(project => project.id === 'eme-select' && !project.archivedDevelopment)
        ? emeselectCaptureLink(user.id) : null} />}
  </ClientesPageClient>
}
