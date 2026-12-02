import 'server-only'

import Link from 'next/link'
import { directorBoard } from '@/lib/company/director'
import { FRONTS } from '@/lib/meta-w-fronts'
import { getDashboardAlerts } from '@/lib/mf-control/alerts'
import { todayActions, todayIssues, waitingOnOwner } from '@/lib/today'

function Column({ title, count, empty, children, footer }: {
  title: string
  count: number | null
  empty: string
  children: React.ReactNode
  footer: React.ReactNode
}) {
  const headingId = 'hoje-' + title.toLowerCase().replace(/[^a-z]+/g, '-')
  return (
    <section aria-labelledby={headingId} className="flex min-w-0 flex-col rounded-xl border border-border bg-card">
      <header className="flex items-baseline justify-between gap-2 border-b border-border px-5 py-4">
        <h2 id={headingId} className="font-semibold">{title}</h2>
        {count !== null && <span className="text-sm tabular-nums text-muted-foreground">{count}</span>}
      </header>
      {count === null ? (
        <p className="flex-1 px-5 py-4 text-sm text-muted-foreground">Não foi possível carregar agora.</p>
      ) : count === 0 ? (
        <p className="flex-1 px-5 py-4 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ol className="flex-1 divide-y divide-border">{children}</ol>
      )}
      <footer className="border-t border-border px-5 py-3 text-sm">{footer}</footer>
    </section>
  )
}

export async function TodayBoard({ ownerId }: { ownerId: string }) {
  const [board, alerts] = await Promise.all([
    directorBoard(ownerId).catch(() => null),
    getDashboardAlerts().catch(() => null),
  ])
  const rows = board?.rows ?? null
  const actions = rows ? todayActions(rows) : null
  const issues = rows || alerts ? todayIssues(rows ?? [], alerts ?? []) : null
  const waiting = waitingOnOwner(FRONTS)

  return (
    <div className="mb-6 grid gap-4 lg:grid-cols-3">
      <Column
        title="Com quem falar hoje"
        count={actions?.length ?? null}
        empty="Nenhum contato com retorno marcado. Abra os próximos contatos e escolha cinco."
        footer={<Link className="underline underline-offset-4" href="/clientes#prospeccao">Abrir próximos contatos</Link>}
      >
        {actions?.map(action => (
          <li key={action.slug} className="px-5 py-3">
            <Link href={'/clientes?projeto=' + action.slug + '#prospeccao'} className="font-medium hover:underline">{action.name}</Link>
            <p className="mt-0.5 text-sm">{action.action}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {action.due > 0 ? <strong className="font-semibold text-foreground">{action.due} retorno(s) para hoje</strong> : 'Sem retorno vencido'}
              {' · '}{action.contacts} contato(s) em aberto
            </p>
          </li>
        ))}
      </Column>

      <Column
        title="O que está quebrado"
        count={issues?.length ?? null}
        empty="Nada quebrado. Todos os produtos responderam na última verificação."
        footer={<Link className="underline underline-offset-4" href="/monitoramento">Abrir monitoramento</Link>}
      >
        {issues?.map(issue => (
          <li key={issue.key} className="px-5 py-3">
            <p className="font-medium">{issue.title}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">{issue.detail}</p>
          </li>
        ))}
      </Column>

      <Column
        title="Depende de você"
        count={waiting.length}
        empty="Nenhuma frente esperando por você."
        footer={<Link className="underline underline-offset-4" href="/meta-w#frentes">Ver todas as frentes</Link>}
      >
        {waiting.map(front => (
          <li key={front.id} className="px-5 py-3">
            <p className="font-medium">{front.name}</p>
            <p className="mt-0.5 text-sm">{front.next}</p>
          </li>
        ))}
      </Column>
    </div>
  )
}
