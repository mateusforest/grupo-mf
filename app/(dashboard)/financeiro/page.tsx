import { DollarSign, TrendingUp, BarChart3, CreditCard, Percent, PieChart } from 'lucide-react'
import { MetricCard } from '@/components/metric-card'
import { RevenueChart } from '@/components/revenue-chart'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { getFinanceDashboardData } from '@/lib/mf-control/finance'
import { getAuthenticatedUser } from '@/lib/auth/session'
import { readPersonalGoal } from '@/lib/meta-w-server'
import { summarize } from '@/lib/meta-w'
import Link from 'next/link'
import { getProjectIntegrations } from '@/lib/mf-control/integrations'
import { featuredIds } from '@/lib/central/portfolio'
import { canUseCommercialCenter } from '@/lib/company/owner'

async function readAtendaStripe() {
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
    return report as { paidCents: number; monthCents: number; payments: number; capturedAt: string }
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
        </> : <p className="text-sm text-muted-foreground">Consulta ao Stripe do Atenda indisponível.</p>}
      </section>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard title="Receita Bruta" value={formatCurrency(finance.totalRevenue)} icon={<DollarSign className="size-5" />} />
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
        </dl></section>}
      <Tabs defaultValue="receita" className="space-y-6">
        <TabsList>
          <TabsTrigger value="receita">Receita</TabsTrigger>
          <TabsTrigger value="custos">Custos</TabsTrigger>
          <TabsTrigger value="margem">Margem</TabsTrigger>
          <TabsTrigger value="assinaturas">Assinaturas</TabsTrigger>
        </TabsList>

        <TabsContent value="receita" className="mf-analysis-grid">
          {finance.monthlyRevenue.length > 0 ? (
            <div className="rounded-xl border border-border bg-card">
              <div className="border-b border-border p-5">
                <h3 className="font-semibold">Receita mensal</h3>
                <p className="text-sm text-muted-foreground">Histórico real consolidado de snapshots</p>
              </div>
              <div className="p-5">
                <RevenueChart data={finance.monthlyRevenue} dataKey="revenue" />
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-border bg-card p-8 text-center">
              <p className="font-medium">Nenhum dado de receita disponível</p>
              <p className="mt-1 text-sm text-muted-foreground">
                A série mensal aparecerá aqui quando houver histórico real suficiente.
              </p>
            </div>
          )}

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
            {finance.hasAnySnapshot ? (
              <>
                <p className="font-medium">Margem calculada a partir do lucro estimado real</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  A margem é derivada de lucro estimado dividido pela receita total consolidada dos snapshots mais recentes.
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
            <MetricCard title="MRR" value={formatCurrency(finance.totalMrr)} icon={<CreditCard className="size-5" />} />
            <MetricCard title="ARR" value={formatCurrency(finance.totalArr)} icon={<BarChart3 className="size-5" />} />
            <MetricCard title="ARPU" value={formatCurrency(finance.arpu)} icon={<PieChart className="size-5" />} />
          </div>

          <div className="rounded-xl border border-border bg-card">
            <div className="border-b border-border p-5">
              <h3 className="font-semibold">Assinaturas por produto</h3>
              <p className="text-sm text-muted-foreground">Produtos sem snapshot permanecem visíveis com estado vazio</p>
            </div>
            <div className="divide-y divide-border">
              {finance.products.map((product) => (
                <div key={product.id} className="grid gap-3 px-4 py-3 sm:grid-cols-[1.2fr_1fr_1fr] sm:items-center">
                  <div>
                    <p className="font-medium">{product.name}</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {product.hasSnapshot ? `Última sincronização: ${formatDate(product.lastSyncAt)}` : 'Produto cadastrado. Aguardando integração.'}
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
