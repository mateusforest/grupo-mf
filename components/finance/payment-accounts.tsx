import { Landmark, CreditCard, Wallet } from 'lucide-react'
import type { Money, PaymentAccount } from '@/lib/mf-control/payment-accounts'
import { formatFinanceDate } from '@/components/finance/atenda-stripe-card'

const PROVIDER = {
  stripe: { name: 'Stripe', Icon: CreditCard },
  mercadopago: { name: 'Mercado Pago', Icon: Wallet },
  bank: { name: 'Banco', Icon: Landmark },
} as const

const STATUS: Record<PaymentAccount['status'], string> = {
  ok: 'Ligada',
  refused: 'Chave não aceita',
  unauthorized: 'Chave recusada',
  unavailable: 'Sem resposta',
  manual: 'Sem leitura automática',
}

function money(values: Money | null) {
  const entries = Object.entries(values ?? {})
  if (!entries.length) return values ? 'R$ 0,00' : '—'
  return entries.map(([currency, cents]) =>
    (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency })).join(' + ')
}

export function PaymentAccounts({ accounts }: { accounts: PaymentAccount[] }) {
  const online = accounts.filter(account => account.provider !== 'bank')
  const consulted = accounts[0]?.capturedAt ?? null

  return <section id="contas-de-recebimento" aria-labelledby="contas-title" className="scroll-mt-6 space-y-3">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 id="contas-title" className="font-semibold">Contas de recebimento</h2>
      {consulted && <p className="text-sm text-muted-foreground">
        Consultado em <time dateTime={consulted}>{formatFinanceDate(consulted)}</time> · atualiza a cada 15 minutos
      </p>}
    </div>
    {!online.length && <p className="rounded-lg border bg-muted p-4 text-sm text-muted-foreground">
      Nenhuma conta do Stripe ou do Mercado Pago ligada ainda. Cada conta entra com uma chave só de leitura,
      guardada no servidor.
    </p>}
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {accounts.map(account => {
        const { name, Icon } = PROVIDER[account.provider]
        return <article key={account.id} className="min-w-0 rounded-2xl border bg-card p-5 shadow-card">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <Icon aria-hidden="true" className="size-9 shrink-0 rounded-lg bg-muted p-2" />
              <div className="min-w-0">
                <h3 className="truncate font-semibold">{account.label}</h3>
                <p className="text-xs text-muted-foreground">{name}</p>
              </div>
            </div>
            <span className={'shrink-0 rounded-full px-2 py-1 text-xs ' +
              (account.status === 'ok' ? 'bg-primary/20 text-[var(--ice-deep)]' : 'bg-muted text-muted-foreground')}>
              {STATUS[account.status]}
            </span>
          </div>
          {account.status === 'ok' ? <dl className="mt-4 grid grid-cols-2 gap-3 border-t pt-4">
            <div>
              <dt className="text-xs text-muted-foreground">Recebido no mês</dt>
              <dd className="mt-1 break-words text-lg font-semibold tabular-nums">{money(account.monthGross)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Pagamentos no mês</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums">
                {account.monthCount.toLocaleString('pt-BR')}{account.truncated ? '+' : ''}
              </dd>
            </div>
            {account.available && <div>
              <dt className="text-xs text-muted-foreground">Saldo disponível</dt>
              <dd className="mt-1 break-words font-medium tabular-nums">{money(account.available)}</dd>
            </div>}
            {account.pending && <div>
              <dt className="text-xs text-muted-foreground">A liberar</dt>
              <dd className="mt-1 break-words font-medium tabular-nums">{money(account.pending)}</dd>
            </div>}
            {account.monthNet && <div>
              <dt className="text-xs text-muted-foreground">Líquido das taxas</dt>
              <dd className="mt-1 break-words font-medium tabular-nums">{money(account.monthNet)}</dd>
            </div>}
          </dl> : <p className="mt-4 border-t pt-4 text-sm text-muted-foreground">{account.message}</p>}
          {account.truncated && <p className="mt-3 text-xs text-muted-foreground">
            Mais de 500 pagamentos no mês: o total mostrado cobre os 500 mais recentes.
          </p>}
        </article>
      })}
    </div>
    <p className="text-xs text-muted-foreground">
      Valores lidos direto de cada conta, já sem os estornos. Não entram na Receita Bruta abaixo, para não contar
      duas vezes o que os produtos já informam.
    </p>
  </section>
}
