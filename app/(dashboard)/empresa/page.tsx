import { MetricCard } from '@/components/metric-card'
import { redirect } from 'next/navigation'
import { CompanyConsole } from '@/components/company/company-console'
import { ProjectWork } from '@/components/company/project-work'
import { getAuthenticatedUser } from '@/lib/auth/session'
import { canUseTeamApi, isCompanyOwnerId } from '@/lib/company/owner'
import { createSupabaseAdminClient } from '@/lib/supabase/admin'
import { TASK_STATUS } from '@/lib/company/catalog'
import { getCompanyTasks } from '@/lib/company/server'
import { getProjectIntegrations } from '@/lib/mf-control/integrations'
import { getDashboardProducts } from '@/lib/mf-control/products'
import { INTEGRATED_PROJECTS } from '@/lib/mf-control/integrations-config'
export const dynamic = 'force-dynamic'
export default async function CompanyPage() {
  const user = await getAuthenticatedUser()
  if (!user) redirect('/login?redirectTo=/empresa')
  if (!isCompanyOwnerId(user.id)) {
    const { data, error } = await createSupabaseAdminClient().from('mf_agent_tasks')
      .select('id,prompt,status,result').eq('actor_id', user.id).order('created_at', { ascending: false })
    if (error) throw error
    return <section className="mf-workspace">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="mf-workspace-title">Empresa digital</h1>
        {canUseTeamApi(user.id) && <a className="mf-team-link" href="/empresa/equipe">Abrir equipe Claude + Codex</a>}
      </header>
      <ProjectWork userId={user.id} />
      <div className="grid gap-3 sm:grid-cols-3">
        <MetricCard title="Na fila" value={String(data.filter(task => task.status === 'queued').length)} />
        <MetricCard title="Em execução" value={String(data.filter(task => task.status === 'running').length)} />
        <MetricCard title="Aguardando revisão" value={String(data.filter(task => task.status === 'review').length)} />
      </div>
      <section className="rounded-xl border bg-card p-5 shadow-card">
      <h2 className="mb-3 text-lg font-semibold">Minhas tarefas</h2>
      {data.length === 0 && <p className="rounded-lg bg-muted p-5 text-muted-foreground">Nenhuma tarefa registrada nesta conta.</p>}
      <ul className="space-y-3">{data.map(task => <li key={task.id} className="rounded-lg border p-4">
        <p>{task.prompt}</p>
        <small>{TASK_STATUS[task.status] ?? task.status}</small>
        {task.result && <div className="mt-4 whitespace-pre-wrap border-t pt-4">{task.result}</div>}
      </li>)}</ul>
      </section>
    </section>
  }
  const [tasks, projects, products] = await Promise.all([
    getCompanyTasks(),
    getProjectIntegrations(),
    getDashboardProducts(),
  ])
  const selected = products
    .filter((p) => INTEGRATED_PROJECTS.some((i) => i.slug === p.slug))
    .map((p) => {
      const reported = projects.find((project) => project.slug === p.slug)
        ?.report?.metrics.recognizedRevenueCents
      return {
        ...p,
        revenue: p.revenue ?? (reported !== undefined ? reported / 100 : null),
      }
    })
  const revenue = selected.filter((p) => p.revenue !== null),
    mrr = selected.filter((p) => p.mrr !== null)
  return (
    <>
    <a className="mf-team-link" href="/empresa/equipe">Abrir equipe Claude + Codex</a>
    <ProjectWork userId={user.id} />
    <CompanyConsole
      initialTasks={tasks}
      projects={projects}
      finance={{
        revenue: revenue.length
          ? revenue.reduce((s, p) => s + (p.revenue ?? 0), 0)
          : null,
        mrr: mrr.length ? mrr.reduce((s, p) => s + (p.mrr ?? 0), 0) : null,
        coverage: revenue.length,
      }}
      canOperate
      aiConfigured={Boolean(
        process.env.MF_AGENT_MODEL &&
        (process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN),
      )}
    /></>
  )
}
