import Link from 'next/link'
import { readCentral } from '@/lib/central/server'
import { commercialPriority } from '@/lib/central/portfolio'
import { canUseTeamApi } from '@/lib/company/owner'

export async function ProjectWork({userId}: {userId: string}) {
  const state = await readCentral(userId).catch(() => undefined)
  if (state === undefined) return <p role="status">Não foi possível carregar as próximas entregas nesta consulta.</p>
  if (!state) return null
  const featured = commercialPriority.flatMap(({id}) => state.projects.filter(p => p.id === id && !p.archivedDevelopment))
  if (!featured.length) return null
  return <section className="rounded-xl border bg-card p-5 shadow-card">
    <h2 className="text-lg font-semibold">Próximas entregas por projeto</h2>
    <ul className="mt-3 divide-y">{featured.map(project => <li key={project.id} className="grid gap-3 py-3 md:grid-cols-[1fr_auto] md:items-center">
      <div><h3 className="font-semibold">{project.name}</h3><p className="text-sm text-muted-foreground">{project.nextAction}</p></div>
      <div className="flex flex-wrap gap-4 text-sm font-medium underline">
        {canUseTeamApi(userId) && <Link href={'/empresa/equipe?projeto=' + project.id}>Preparar com a equipe</Link>}
        <Link href={'/clientes?projeto=' + project.id + '#prospeccao'}>Contatos</Link>
      </div></li>)}</ul>
  </section>
}
