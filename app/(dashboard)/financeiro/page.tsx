import { DollarSign, TrendingUp, BarChart3, CreditCard, Percent, PieChart } from 'lucide-react'
import { MetricCard } from '@/components/metric-card'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { getFinanceDashboardData } from '@/lib/mf-control/finance'
import { getAuthenticatedUser } from '@/lib/auth/session'
import { readPersonalGoal } from '@/lib/meta-w-server'
import { GOAL_DEADLINE, summarize } from '@/lib/meta-w'
import { cashByProject, financialMeasures, meanPayment } from '@/lib/mf-control/finance-measures'
import Link from 'next/link'
import { getProjectIntegrations } from '@/lib/mf-control/integrations'
import { featuredIds, financialDataNotes, financialPriorityIds } from '@/lib/central/portfolio'
import { canUseCommercialCenter } from '@/lib/company/owner'

type AtendaRecurring = { mrrCents: number, arrCents: number, activeCustomers: number, capturedAt: string }
type AtendaStripe = { paidCents: number, monthCents: number, payments: number, capturedAt: string, recurring: AtendaRecurring | null }

async function readAtendaStripe(): Promise<AtendaStripe | null> {
  const token = process.env.MF_ATENDA_FINANCE_TOKEN
  if (!token) return null
  try {
    const response = await fetch('https://atendadot.com/api/mf-finance', {
      headers: { Authorization: 'Bearer ' + token }, cache: 'no-store',
      redirect: 'error', signal: AbortSignal.timeout(15000),
    })
    if (!response.ok) return null
    const report = await response.json()
    if (![report.paidCents, report.monthCents, report.payments].every(value => Number.isSafeInteger(value) && value >= 0) ||
        typeof report.capturedAt !== 'string' || !Number.isFinite(Date.parse(report.capturedAt))) return null
    const source = report.recurring
    const recurring = source && [source.mrrCents, source.arrCents, source.activeCustomers].every(value => Number.isSafeInteger(value) && value >= 0) &&
      source.arrCents === source.mrrCents * 12 && typeof source.capturedAt === 'string' && Number.isFinite(Date.parse(source.capturedAt))
      ? source as AtendaRecurring : null
    return { paidCents: report.paidCents, monthCents: report.monthCents, payments: report.payments, capturedAt: report.capturedAt, recurring }
  } catch {
    return null
  }
}

function formatCurrency(value: number | null) {
  if (value === null) return '—'

  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value)
}

function formatPercent(value: number | null) {
  if (value === null) return '—'
  return `${value.toFixed(1)}%`
}

function formatDate(value: string | null) {
  if (!value) return 'Produto cadastrado. Aguardando integração.'

  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Sao_Paulo',
  }).format(new Date(value))
}

export default async function FinanceiroPage() {
  const userPromise = getAuthenticatedUser()
  const [finance, user, integrations, atendaStripe] = await Promise.all([
    getFinanceDashboardData(), userPromise, getProjectIntegrations(featuredIds).catch(() => null),
    userPromise.then(account => canUseCommercialCenter(account?.id) ? readAtendaStripe() : null),
  ])
  const reports = new Map<string, NonNullable<typeof integrations>[number]['report']>(
    integrations?.map(project => [project.slug, project.report]),
  )
  const goal = user && await readPersonalGoal(user.id).catch(() => undefined)
  const totals = goal && summarize(goal)
  const pipeline = goal ? cashByProject(goal) : []
  const recurringPriority = finance.products.filter(product => (financialPriorityIds as readonly string[]).includes(product.slug)).map(product => {
    const stripe = product.slug === 'atenda' ? atendaStripe?.recurring : null
    return stripe ? {...product, mrr: stripe.mrrCents / 100, arr: stripe.arrCents / 100, activeCustomers: stripe.activeCustomers, lastSyncAt: stripe.capturedAt,
      recurringSource: 'Stripe Atenda · assinaturas ativas sem cancelamento agendado · valor contratual bruto'} :
      {...product, recurringSource: product.hasSnapshot ? 'Snapshot financeiro' : 'Sem fonte de recorrência'}
  })
  const recurring = financialMeasures(recurringPriority)
  const financeNotes = financialPriorityIds.map(slug => ({slug, note: financialDataNotes[slug]}))
  const projectNames = new Map(finance.products.map(product => [product.slug, product.name]))
  for (const project of goal?.privateProjects ?? []) projectNames.set(project.id, project.name)
  const displayName = (slug: string) => ({eme:'M', 'eme-spatial':'Spatial', 'eme-select':'M Select'} as Record<string,string>)[slug] ?? projectNames.get(slug) ?? slug

  return (
    <div className="mf-workspace">
      <div>
        <h1 className="mf-workspace-title">Financeiro</h1>
        <p className="mt-1 text-muted-foreground">Análise financeira completa do Grupo MF.</p>
      </div>

      {canUseCommercialCenter(user?.id) && <section id="atenda-stripe" className="rounded-xl border bg-card p-5">
        <h2 className="font-semibold">Atenda · Pagamentos Stripe</h2>
        {atendaStripe ? <>
          <p className="mt-2">Acumulado bruto <strong>{formatCurrency(atendaStripe.paidCents / 100)}</strong> · No mês <strong>{formatCurrency(atendaStripe.monthCents / 100)}</strong></p>
          <p className="text-sm text-muted-foreground">{atendaStripe.payments} pagamentos de faturas · {formatDate(atendaStripe.capturedAt)}</p>
          <p className="mt-2 text-sm">Ticket médio por pagamento de fatura: <strong>{formatCurrency(meanPayment(atendaStripe.paidCents, atendaStripe.payments))}</strong></p>
          <p className="text-xs text-muted-foreground">Acumulado do Stripe, sem misturar com receita da origem, MRR ou caixa da Meta W.</p>
        </> : <p className="text-sm text-muted-foreground">Consulta ao Stripe do Atenda indisponível.</p>}
      </section>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard title="Receita bruta dos snapshots" value={formatCurrency(finance.totalRevenue)} icon={<DollarSign className="size-5" />} />
        <MetricCard title="Receita Líquida" value={formatCurrency(finance.netRevenue)} icon={<TrendingUp className="size-5" />} />
        <MetricCard title="Margem" value={formatPercent(finance.margin)} icon={<Percent className="size-5" />} />
        <MetricCard title="Lucro" value={formatCurrency(finance.estimatedProfit)} icon={<BarChart3 className="size-5" />} />
      </div>

      {goal === undefined && <p role="status">Não foi possível consultar o saldo da meta pessoal.</p>}
      {totals && <section id="entrada-m3" className="rounded-xl border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Entrada da M3 até 25/12</h2>
          <a href="/meta-w#w-opportunities" className="text-sm font-medium underline">Conferir recebimentos na Meta W</a></div>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {([['Saldo reservado', totals.balance], ['Falta reservar', totals.gap], ['A receber · combinado', totals.agreed - totals.balance],
            ['Em proposta', totals.possible - totals.agreed]] as const).map(([label, cents]) =>
            <div key={label}><dt className="text-sm text-muted-foreground">{label}</dt><dd className="text-xl font-semibold">{formatCurrency(cents / 100)}</dd></div>)}
        </dl>
        <p className="mt-4 text-sm text-muted-foreground">Cenários até {GOAL_DEADLINE.split('-').reverse().join('/')}: {formatCurrency(totals.agreed / 100)} com os valores combinados e {formatCurrency(totals.possible / 100)} se todas as propostas previstas entrarem. Valores previstos não são caixa recebido.</p>
        <h3 className="mt-4 font-semibold">Contribuição registrada por projeto</h3>
        <p className="mb-2 text-xs text-muted-foreground">Só lançamentos da Meta W. O saldo inicial não é atribuído a produto. Receita, MRR e valores de fontes externas não entram aqui automaticamente.</p>
        {pipeline.length ? <div className="overflow-x-auto">
          <table className="w-full min-w-[31rem] text-left text-sm">
            <thead><tr className="border-b text-muted-foreground"><th className="py-2">Projeto</th><th>Caixa líquido registrado</th><th>Combinado</th><th>Em proposta</th></tr></thead>
            <tbody>{pipeline.map(row => <tr className="border-b" key={row.projectId ?? 'sem-projeto'}>
              <th scope="row" className="py-2 font-medium">{row.projectId ? displayName(row.projectId) : 'Sem vínculo com projeto'}</th>
              <td>{formatCurrency(row.receivedCents / 100)}</td><td>{formatCurrency(row.agreedCents / 100)}</td><td>{formatCurrency(row.proposalCents / 100)}</td>
            </tr>)}</tbody>
          </table></div> : <p className="text-sm text-muted-foreground">Nenhum lançamento ou oportunidade no prazo.</p>}
        </section>}
      <details className="rounded-xl border bg-card p-5">
        <summary className="cursor-pointer font-semibold">O que já entra nos números por produto</summary>
        <dl className="mt-3 space-y-3 text-sm">{financeNotes.map(({slug,note}) => <div key={slug}><dt className="font-medium">{displayName(slug)}</dt><dd className="text-muted-foreground">{note}</dd></div>)}</dl>
        <p className="mt-3 text-xs text-muted-foreground">Editor MF é ferramenta interna; Central Trading Pro segue em validação.</p>
      </details>
      <Tabs defaultValue="receita" className="space-y-6">
        <TabsList>
          <TabsTrigger value="receita">Receita</TabsTrigger>
          <TabsTrigger value="custos">Custos</TabsTrigger>
          <TabsTrigger value="margem">Margem</TabsTrigger>
          <TabsTrigger value="assinaturas">Assinaturas</TabsTrigger>
        </TabsList>

        <TabsContent value="receita" className="mf-analysis-grid">
          <div className="rounded-xl border border-border bg-card p-6">
            <h3 className="font-semibold">Receita por mês</h3>
            <p className="mt-2 text-sm text-muted-foreground">O histórico anterior contém snapshots acumulados. A série fica indisponível até existir uma fonte com receita do mês, para não somar o mesmo valor mais de uma vez.</p>
          </div>

          <div className="rounded-xl border border-border bg-card">
            <div className="border-b border-border p-5">
              <h3 className="font-semibold">Receita por produto</h3>
              <p className="text-sm text-muted-foreground">Últimos dados financeiros e status da fonte por produto</p>
            </div>
            <div className="max-h-[32rem] overflow-auto divide-y divide-border">
              {finance.products.map((product) => {
                const report = reports.get(product.slug)
                const recognized = report?.metrics.recognizedRevenueCents
                const monthly = report?.metrics.recognizedRevenueMonthCents
                const sourceState = report && recognized !== undefined
                  ? 'Financeiro na origem · ' + formatDate(report.capturedAt)
                  : product.hasSnapshot ? 'Snapshot financeiro · ' + formatDate(product.lastSyncAt)
                  : report ? 'Só dados operacionais · ' + formatDate(report.capturedAt)
                  : !integrations && featuredIds.includes(product.slug) ? 'Consulta à origem indisponível' : 'Sem dados financeiros recebidos'
                return (
                <div id={'produto-' + product.slug} key={product.id} className="grid gap-3 px-4 py-3 sm:grid-cols-[1.2fr_1fr_1fr] sm:items-center">
                  <div>
                    <Link href={'/produtos/' + product.slug} className="font-medium underline">{product.name}</Link>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {sourceState}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">{recognized !== undefined ? 'Receita reconhecida na origem · acumulada' : 'Receita do snapshot'}</p>
                    <p className="mt-1 font-medium tabular-nums">{formatCurrency(recognized !== undefined ? recognized / 100 : product.revenue)}</p>
                    {monthly !== undefined && <p className="mt-1 text-xs text-muted-foreground">
                      No mês · {formatCurrency(monthly / 100)}
                    </p>}
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Lucro Estimado</p>
                    <p className="mt-1 font-medium tabular-nums">{formatCurrency(product.estimatedProfit)}</p>
                  </div>
                </div>
                )
              })}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="custos" className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <MetricCard title="Custo IA Total" value={formatCurrency(finance.totalAiCost)} icon={<DollarSign className="size-5" />} />
          </div>

          <div className="rounded-xl border border-border bg-card">
            <div className="border-b border-border p-5">
              <h3 className="font-semibold">Custos por produto</h3>
              <p className="text-sm text-muted-foreground">Somente custos reais disponíveis no snapshot atual</p>
            </div>
            <div className="divide-y divide-border">
              {finance.products.map((product) => (
                <div key={product.id} className="flex items-center justify-between gap-3 p-5">
                  <div>
                    <p className="font-medium">{product.name}</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {product.hasSnapshot ? 'Custo de IA do último snapshot' : 'Produto cadastrado. Aguardando integração.'}
                    </p>
                  </div>
                  <p className="font-medium tabular-nums">{formatCurrency(product.aiCost)}</p>
                </div>
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="margem" className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <MetricCard title="Margem Estimada" value={formatPercent(finance.margin)} icon={<Percent className="size-5" />} />
            <MetricCard title="Lucro Estimado" value={formatCurrency(finance.estimatedProfit)} icon={<BarChart3 className="size-5" />} />
          </div>

          <div className="rounded-xl border border-border bg-card p-8 text-center">
            {finance.margin !== null ? (
              <>
                <p className="font-medium">Margem calculada a partir do lucro estimado real</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  A margem usa apenas os produtos cujo mesmo snapshot informa lucro estimado e receita. Não representa os produtos sem esses dois dados.
                </p>
              </>
            ) : (
              <>
                <p className="font-medium">Nenhum dado de margem disponível</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Ainda não há informações suficientes para calcular margem e resultado.
                </p>
              </>
            )}
          </div>
        </TabsContent>

        <TabsContent value="assinaturas" className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <MetricCard title="MRR medido" value={formatCurrency(recurring.totalMrr)} icon={<CreditCard className="size-5" />} />
            <MetricCard title="ARR anualizado / informado" value={formatCurrency(recurring.totalArr)} icon={<BarChart3 className="size-5" />} />
            <MetricCard title="MRR por cliente ativo" value={formatCurrency(recurring.arpu)} icon={<PieChart className="size-5" />} />
          </div>

          <div className="rounded-xl border border-border bg-card">
            <div className="border-b border-border p-5">
              <h3 className="font-semibold">Assinaturas por produto</h3>
              <p className="text-sm text-muted-foreground">Apenas coletas dos últimos 7 dias da carteira financeira prioritária entram nos totais. Cobertura: {recurring.mrrSources} fontes de MRR, {recurring.arrSources} de ARR e {recurring.arpaSources} de MRR por cliente. ARR sem valor informado é estimado em MRR × 12. MRR por cliente não é ticket médio por venda.</p>
            </div>
            <div className="divide-y divide-border">
              {recurringPriority.map((product) => (
                <div key={product.id} className="grid gap-3 px-4 py-3 sm:grid-cols-[1.2fr_1fr_1fr] sm:items-center">
                  <div>
                    <p className="font-medium">{product.name}</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {product.recurringSource}{product.lastSyncAt ? ' · ' + formatDate(product.lastSyncAt) : ''}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">MRR</p>
                    <p className="mt-1 font-medium tabular-nums">{formatCurrency(product.mrr)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">ARR</p>
                    <p className="mt-1 font-medium tabular-nums">{formatCurrency(product.arr)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
