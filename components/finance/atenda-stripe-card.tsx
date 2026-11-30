import { CircleCheck, CreditCard } from 'lucide-react'
import type { AtendaStripeReport } from '@/lib/mf-control/atenda-finance'

export function formatFinanceCurrency(value: number | null) {
  if (value === null) return '—'

  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value)
}

export function formatFinanceDate(value: string | null) {
  if (!value) return 'Produto cadastrado. Aguardando integração.'

  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Sao_Paulo',
  }).format(new Date(value))
}

export function AtendaStripeCard({ report }: { report: AtendaStripeReport | null }) {
  return <section id="atenda-stripe" aria-labelledby="atenda-stripe-title"
    className="min-w-0 scroll-mt-6 rounded-2xl border border-sidebar-border bg-sidebar p-5 shadow-card sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <CreditCard aria-hidden="true" className="size-9 shrink-0 rounded-lg bg-sidebar-accent p-2" />
        <h2 id="atenda-stripe-title" className="text-lg font-semibold">Atenda · Pagamentos Stripe</h2>
      </div>
      {report && <span className="flex items-center gap-1.5 rounded-full bg-sidebar-accent px-2.5 py-1 text-xs font-semibold">
        <CircleCheck aria-hidden="true" className="size-3.5" /> Produção
      </span>}
    </div>
    {report ? <>
      <dl className="mt-5 grid gap-3 border-t border-sidebar-border pt-4 sm:grid-cols-[repeat(3,minmax(0,1fr))]">
        <div>
          <dt className="text-sm text-muted-foreground">Acumulado bruto</dt>
          <dd id="stripe-paid-total" className="mt-1 break-words text-2xl font-semibold tracking-tight tabular-nums">{formatFinanceCurrency(report.paidCents / 100)}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">No mês</dt>
          <dd id="stripe-paid-month" className="mt-1 break-words text-2xl font-semibold tracking-tight tabular-nums">{formatFinanceCurrency(report.monthCents / 100)}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Pagamentos</dt>
          <dd id="stripe-payment-count" className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{report.payments.toLocaleString('pt-BR')}</dd>
        </div>
      </dl>
      <p className="mt-4 text-xs text-muted-foreground">
        Faturas do Atenda em reais · Consultado em <time dateTime={report.capturedAt}>{formatFinanceDate(report.capturedAt)}</time>
      </p>
    </> : <p className="mt-4 text-sm text-muted-foreground">O Stripe do Atenda não respondeu nesta consulta.</p>}
  </section>
}
