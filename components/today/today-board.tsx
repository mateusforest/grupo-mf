import 'server-only'

import Link from 'next/link'
import { OperationQueues } from './operation-queues'
import { priorityProjects, featuredIds } from '@/lib/central/portfolio'
import { directorBoard } from '@/lib/company/director'
import { DeskInstruments } from './desk-instruments'
import { readPersonalGoal } from '@/lib/meta-w-server'
import { FRONTS, FRONTS_CHECKED_AT } from '@/lib/meta-w-fronts'
import { getDashboardAlerts } from '@/lib/mf-control/alerts'
import { getProjectIntegrations } from '@/lib/mf-control/integrations'
import { todayActions, todayIssues, todayNumbers, waitingOnOwner } from '@/lib/today'

const brl = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const count = (value: number) => value.toLocaleString('pt-BR')
const blank = <span className="text-muted-foreground">—</span>

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="mf-kpi rounded-xl border border-border bg-card p-5 shadow-card">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{note}</p>
    </div>
  )
}


export async function TodayBoard({ ownerId }: { ownerId: string }) {
  const [board, alerts, integrations, goal] = await Promise.all([
    directorBoard(ownerId).catch(() => null),
    getDashboardAlerts().catch(() => null),
    getProjectIntegrations(featuredIds).catch(() => null),
    readPersonalGoal(ownerId).catch(() => null),
  ])
  const rows = board?.rows ?? null
  const actions = rows ? todayActions(rows) : null
  const issues = rows || alerts ? todayIssues(rows ?? [], alerts ?? []) : null
  const waiting = waitingOnOwner(FRONTS)
  const numbers = integrations && todayNumbers(priorityProjects.map(project => {
    const report = integrations.find(item => item.slug === project.slug)?.report
    return { slug: project.slug, name: project.name, metrics: report?.metrics ?? null, capturedAt: report?.capturedAt ?? null }
  }))
  const updated = numbers?.oldestReportAt
    ? 'Relatórios recebidos desde ' + new Date(numbers.oldestReportAt).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
    : 'Nenhum relatório recebido ainda'

  return (
    <>
      <DeskInstruments projects={priorityProjects.map(project => ({ ...project, readiness: FRONTS.find(f => f.id === project.slug)?.readiness ?? null }))}
        goal={goal} contacts={rows?.reduce((sum,row) => sum+row.contacts,0) ?? null} due={rows?.reduce((sum,row) => sum+row.due,0) ?? null}
        waiting={FRONTS.filter(front => front.waitsOnOwner).length} checked={FRONTS_CHECKED_AT} />
      <OperationQueues actions={actions} issues={issues} waiting={waiting} />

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
