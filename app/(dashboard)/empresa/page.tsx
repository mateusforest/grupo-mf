import { redirect } from 'next/navigation'
import { CompanyConsole } from '@/components/company/company-console'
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
    return <section className="space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Minhas tarefas</h1>
      {canUseTeamApi(user.id) && <a className="inline-flex rounded-md border px-4 py-2 font-medium" href="/empresa/equipe">Abrir equipe Claude + Codex</a>}
      {data.length === 0 && <p>Nenhuma tarefa registrada nesta conta.</p>}
      <ul className="space-y-3">{data.map(task => <li key={task.id} className="rounded-lg border p-4">
        <p>{task.prompt}</p>
        <small>{TASK_STATUS[task.status] ?? task.status}</small>
        {task.result && <div className="mt-4 whitespace-pre-wrap border-t pt-4">{task.result}</div>}
      </li>)}</ul>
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
    <a className="inline-flex rounded-md border px-4 py-2 font-medium" href="/empresa/equipe">Abrir equipe Claude + Codex</a>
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
