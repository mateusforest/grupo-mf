import 'server-only'

import Link from 'next/link'
import { AlertTriangle, ArrowUpRight, CheckCircle2, Hourglass, MessageCircle } from 'lucide-react'
import { priorityProjects, featuredIds } from '@/lib/central/portfolio'
import { directorBoard } from '@/lib/company/director'
import { GOAL_DEADLINE, todayInSaoPaulo } from '@/lib/meta-w'
import { FRONTS } from '@/lib/meta-w-fronts'
import { getDashboardAlerts } from '@/lib/mf-control/alerts'
import { getProjectIntegrations } from '@/lib/mf-control/integrations'
import { daysUntil, todayActions, todayIssues, todayNumbers, waitingOnOwner } from '@/lib/today'
import { cn } from '@/lib/utils'

const brl = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const count = (value: number) => value.toLocaleString('pt-BR')
const blank = <span className="text-muted-foreground">—</span>

function Column({ title, icon, tone, total, empty, children, footer }: {
  title: string
  icon: React.ReactNode
  tone: 'action' | 'alert' | 'ok' | 'wait'
  total: number | null
  empty: string
  children: React.ReactNode
  footer: React.ReactNode
}) {
  const headingId = 'hoje-' + title.toLowerCase().normalize('NFD').replace(/[^a-z]+/g, '-')
  const chip = {
    action: 'bg-primary text-primary-foreground',
    alert: 'bg-destructive text-white',
    ok: 'bg-success text-success-foreground',
    wait: 'bg-warning text-warning-foreground',
  }[tone]
  return (
    <section aria-labelledby={headingId} className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-card">
      <header className="flex items-center gap-3 border-b border-border px-5 py-4">
        <span aria-hidden="true" className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg [&>svg]:size-4', chip)}>{icon}</span>
        <h2 id={headingId} className="flex-1 text-[15px] font-semibold leading-tight">{title}</h2>
        {total !== null && <span className={cn('rounded-full px-2.5 py-0.5 text-sm font-semibold tabular-nums', total > 0 ? chip : 'bg-muted text-muted-foreground')}>{total}</span>}
      </header>
      {total === null ? (
        <p className="flex-1 px-5 py-4 text-sm text-muted-foreground">Não foi possível carregar agora.</p>
      ) : total === 0 ? (
        <p className="flex-1 px-5 py-4 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ol className="flex-1 divide-y divide-border">{children}</ol>
      )}
      <footer className="border-t border-border bg-muted/40 px-5 py-3 text-sm font-medium">{footer}</footer>
    </section>
  )
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="mf-kpi rounded-xl border border-border bg-card p-5 shadow-card">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{note}</p>
    </div>
  )
}

const more = 'inline-flex items-center gap-1 underline-offset-4 hover:underline'

export async function TodayBoard({ ownerId }: { ownerId: string }) {
  const [board, alerts, integrations] = await Promise.all([
    directorBoard(ownerId).catch(() => null),
    getDashboardAlerts().catch(() => null),
    getProjectIntegrations(featuredIds).catch(() => null),
  ])
  const rows = board?.rows ?? null
  const actions = rows ? todayActions(rows) : null
  const issues = rows || alerts ? todayIssues(rows ?? [], alerts ?? []) : null
  const waiting = waitingOnOwner(FRONTS)
  const numbers = integrations && todayNumbers(priorityProjects.map(project => {
    const report = integrations.find(item => item.slug === project.slug)?.report
    return { slug: project.slug, name: project.name, metrics: report?.metrics ?? null, capturedAt: report?.capturedAt ?? null }
  }))
  const daysLeft = daysUntil(todayInSaoPaulo(), GOAL_DEADLINE)
  const updated = numbers?.oldestReportAt
    ? 'Relatórios recebidos desde ' + new Date(numbers.oldestReportAt).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
    : 'Nenhum relatório recebido ainda'

  return (
    <>
      <p className="flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-full bg-primary px-3 py-1 font-semibold text-primary-foreground tabular-nums">
          {daysLeft === 0 ? 'O prazo da meta chegou' : daysLeft === 1 ? 'Falta 1 dia para o prazo da meta' : 'Faltam ' + daysLeft + ' dias para o prazo da meta'}
        </span>
      </p>

      <div className="grid gap-4 lg:grid-cols-3">
        <Column
          title="Com quem falar hoje"
          icon={<MessageCircle />}
          tone="action"
          total={actions?.length ?? null}
          empty="Nenhum contato com retorno marcado. Abra os próximos contatos e escolha cinco."
          footer={<Link className={more} href="/clientes#prospeccao">Abrir próximos contatos <ArrowUpRight aria-hidden="true" className="size-3.5" /></Link>}
        >
          {actions?.map(action => (
            <li key={action.slug} className="px-5 py-3.5">
              <div className="flex items-baseline justify-between gap-2">
                <Link href={'/clientes?projeto=' + action.slug + '#prospeccao'} className="font-semibold hover:underline">{action.name}</Link>
                {action.due > 0 && <span className="shrink-0 rounded-full bg-destructive px-2 py-0.5 text-xs font-semibold text-white tabular-nums">{action.due} para hoje</span>}
              </div>
              <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{action.action}</p>
              <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">{action.contacts} contato(s) em aberto</p>
            </li>
          ))}
        </Column>

        <Column
          title="O que está quebrado"
          icon={issues?.length ? <AlertTriangle /> : <CheckCircle2 />}
          tone={issues?.length ? 'alert' : 'ok'}
          total={issues?.length ?? null}
          empty="Nada quebrado. Os produtos ligados ao painel responderam na última verificação."
          footer={<Link className={more} href="/monitoramento">Abrir monitoramento <ArrowUpRight aria-hidden="true" className="size-3.5" /></Link>}
        >
          {issues?.map(issue => (
            <li key={issue.key} className="px-5 py-3.5">
              <p className="font-semibold">{issue.title}</p>
              <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{issue.detail}</p>
            </li>
          ))}
        </Column>

        <Column
          title="Depende de você"
          icon={<Hourglass />}
          tone="wait"
          total={waiting.length}
          empty="Nenhuma frente esperando por você."
          footer={<Link className={more} href="/meta-w#frentes">Ver todas as frentes <ArrowUpRight aria-hidden="true" className="size-3.5" /></Link>}
        >
          {waiting.map(front => (
            <li key={front.id} className="px-5 py-3.5">
              <p className="font-semibold">{front.name}</p>
              <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">{front.next}</p>
            </li>
          ))}
        </Column>
      </div>

      <section aria-labelledby="hoje-numeros" className="grid gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="hoje-numeros" className="text-lg font-semibold">Números dos produtos à venda</h2>
          <p className="text-xs text-muted-foreground">{updated}</p>
        </div>
        {numbers ? <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Receita recorrente por mês" value={brl(numbers.mrrCents)} note="Soma das assinaturas ativas" />
            <Stat label="Receita reconhecida no mês" value={brl(numbers.monthRevenueCents)} note="O que os produtos já registraram como recebido" />
            <Stat label="Assinaturas ativas" value={count(numbers.subscriptions)} note="Clientes pagando hoje" />
            <Stat label="Leads em 30 dias" value={count(numbers.leads30d)} note="Interessados que chegaram pelos produtos" />
          </div>
          <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-card">
            <table className="w-full min-w-[560px] text-sm">
              <caption className="sr-only">Números de cada produto à venda, pelo último relatório recebido</caption>
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th scope="col" className="px-5 py-3 font-medium">Produto</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Recorrente/mês</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Recebido no mês</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Assinaturas</th>
                  <th scope="col" className="px-5 py-3 text-right font-medium">Leads 30 dias</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {numbers.lines.map(line => (
                  <tr key={line.slug}>
                    <th scope="row" className="px-5 py-3 text-left font-semibold">
                      {line.name}
                      {!line.reported && <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">sem relatório</span>}
                    </th>
                    <td className="px-3 py-3 text-right tabular-nums">{line.mrrCents === null ? blank : brl(line.mrrCents)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{line.monthRevenueCents === null ? blank : brl(line.monthRevenueCents)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{line.subscriptions === null ? blank : count(line.subscriptions)}</td>
                    <td className="px-5 py-3 text-right tabular-nums">{line.leads30d === null ? blank : count(line.leads30d)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">
            Um traço quer dizer que o produto não informa aquele número. <Link className="underline underline-offset-4" href="/metricas">Ver todas as métricas</Link>
          </p>
        </> : <p className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">Não foi possível ler os relatórios dos produtos agora.</p>}
      </section>
    </>
  )
}
