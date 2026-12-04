import Link from 'next/link'
import { AlertTriangle, ArrowUpRight, CheckCircle2, Hourglass, MessageCircle } from 'lucide-react'
import type { TodayAction, TodayIssue, TodayFront } from '@/lib/today'
import { cn } from '@/lib/utils'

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
    <section aria-labelledby={headingId} data-column={tone} className="desk-column flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-card">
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

const more = 'inline-flex items-center gap-1 underline-offset-4 hover:underline'

export function OperationQueues({ actions, issues, waiting }: { actions: TodayAction[] | null; issues: TodayIssue[] | null; waiting: TodayFront[] }) {
  return (
    <div className="desk-board">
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
              <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">{action.contacts} {action.contacts === 1 ? 'contato em aberto' : 'contatos em aberto'}</p>
            </li>
          ))}
        </Column>

        <Column
          title="Alertas operacionais"
          icon={issues?.length ? <AlertTriangle /> : <CheckCircle2 />}
          tone={issues?.length ? 'alert' : 'ok'}
          total={issues?.length ?? null}
          empty="Nenhum alerta grave ou falha de conexão nos dados consultados."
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
  )
}
