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
import { readAtendaStripe } from '@/lib/mf-control/atenda-finance'
import { AtendaStripeCard, formatFinanceCurrency as formatCurrency, formatFinanceDate as formatDate } from '@/components/finance/atenda-stripe-card'
import { PaymentAccounts } from '@/components/finance/payment-accounts'
import { getPaymentAccounts } from '@/lib/mf-control/payment-accounts-server'
import { ProductSourceAmounts } from '@/components/finance/product-source-amounts'
import { FinanceSourceStatus } from '@/components/finance/finance-source-status'
import { describeFinanceSource } from '@/lib/mf-control/finance-source'
import type { FinanceProductRow } from '@/lib/mf-control/finance'

function formatPercent(value: number | null) {
  if (value === null) return '—'
  return `${value.toFixed(1)}%`
}

export default async function FinanceiroPage() {
  const userPromise = getAuthenticatedUser()
  const [finance, user, integrations, atendaStripe, paymentAccounts] = await Promise.all([
    getFinanceDashboardData(), userPromise, getProjectIntegrations(featuredIds).catch(() => null),
    userPromise.then(account => canUseCommercialCenter(account?.id) ? readAtendaStripe() : null),
    // Só a conta do dono e a da central consultam as contas de recebimento.
    userPromise.then(account => canUseCommercialCenter(account?.id) ? getPaymentAccounts().catch(() => null) : null),
  ])
  const reports = new Map<string, NonNullable<typeof integrations>[number]['report']>(
    integrations?.map(project => [project.slug, project.report]),
  )
  const goal = user && await readPersonalGoal(user.id).catch(() => undefined)
  const totals = goal && summarize(goal)
  const canReadAtenda = canUseCommercialCenter(user?.id)
  const revenueCoverage = finance.products.filter(product => product.revenue !== null).length
  const priorityProducts = finance.products.filter(product => featuredIds.includes(product.slug))
  const laterProducts = finance.products.filter(product => !featuredIds.includes(product.slug))

  function renderRevenueProduct(product: FinanceProductRow) {
    const info = describeFinanceSource(
      product, integrations?.find(source => source.slug === product.slug),
      integrations === null && featuredIds.includes(product.slug),
    )

    return <div id={'produto-' + product.slug} key={product.id}
      className="grid scroll-mt-6 gap-3 px-4 py-4 sm:grid-cols-[1.5fr_1fr_1fr] sm:items-start">
      <div className="min-w-0 space-y-2">
        <Link href={'/produtos/' + product.slug} className="font-semibold underline underline-offset-4">{product.name}</Link>
        <FinanceSourceStatus info={info} />
        {info.nextStep && <p className="text-xs text-muted-foreground">{info.nextStep}</p>}
        {product.slug === 'atenda' && canReadAtenda && <a href="#atenda-stripe" className="inline-block text-xs font-medium text-primary underline">Ver pagamentos Stripe</a>}
      </div>
      <div>
        <p className="text-xs text-muted-foreground">{info.revenueLabel}</p>
        <p className="mt-1 font-medium tabular-nums">{formatCurrency(info.revenue)}</p>
        {info.monthly !== null && <p className="mt-1 text-xs text-muted-foreground">No mês · {formatCurrency(info.monthly)}</p>}
      </div>
      <div>
        <p className="text-xs text-muted-foreground">Lucro estimado</p>
        <p className="mt-1 font-medium tabular-nums">{formatCurrency(product.estimatedProfit)}</p>
      </div>
    </div>
  }

  return (
    <div className="mf-workspace">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="mf-workspace-title">Financeiro</h1>
          <p className="mt-1 text-muted-foreground">Pagamentos, receita e custos por produto.</p>
        </div>
        {canReadAtenda && <a href="#atenda-stripe" className="inline-flex min-h-11 items-center rounded-lg border bg-card px-3 text-sm font-medium text-primary hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring">Pagamentos do Atenda</a>}
      </header>

      {goal === undefined && <p role="status">Não foi possível consultar o saldo da meta pessoal.</p>}
      {(canReadAtenda || totals) && <div className={canReadAtenda && totals ? 'grid min-w-0 gap-4 xl:grid-cols-2' : 'min-w-0'}>
        {canReadAtenda && <AtendaStripeCard report={atendaStripe} />}
        {totals && goal && <section id="entrada-m3" className="min-w-0 rounded-2xl border bg-card p-5 shadow-card sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-x-4"><h2 className="text-lg font-semibold">Entrada da M3 até 25/12</h2>
            <Link href="/meta-w#w-opportunities" className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-4">Conferir recebimentos</Link></div>
          <progress aria-label="Progresso da entrada da M3" className="mt-2 block h-2 w-full accent-primary"
            value={Math.max(0, Math.min(totals.balance, goal.targetCents))} max={goal.targetCents} />
          <dl className="mt-4 grid grid-cols-2 gap-4">
            {([['Saldo reservado', totals.balance], ['Falta reservar', totals.gap], ['A receber', totals.agreed - totals.balance],
              ['Em proposta', totals.possible - totals.agreed]] as const).map(([label, cents]) =>
              <div key={label}><dt className="text-sm text-muted-foreground">{label}</dt><dd className="break-words text-lg font-semibold tabular-nums">{formatCurrency(cents / 100)}</dd></div>)}
          </dl>
        </section>}
      </div>}
      {paymentAccounts && <PaymentAccounts accounts={paymentAccounts} />}
      <section aria-labelledby="finance-summary" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="finance-summary" className="font-semibold">Resumo dos snapshots financeiros</h2>
          <p className="text-sm text-muted-foreground">{revenueCoverage} de {finance.products.length} produtos com receita reportada em snapshot</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard title="Receita Bruta" value={formatCurrency(finance.totalRevenue)} icon={<DollarSign className="size-5" />} />
          <MetricCard title="Receita Líquida" value={formatCurrency(finance.netRevenue)} icon={<TrendingUp className="size-5" />} />
          <MetricCard title="Margem Estimada" value={formatPercent(finance.margin)} icon={<Percent className="size-5" />} />
          <MetricCard title="Lucro Estimado" value={formatCurrency(finance.estimatedProfit)} icon={<BarChart3 className="size-5" />} />
        </div>
      </section>
      <ProductSourceAmounts spatial={reports.get('eme-spatial')} helpu={reports.get('helpu-local')} />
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
                <h2 className="font-semibold">Histórico da receita reportada</h2>
                <p className="text-sm text-muted-foreground">Em cada mês, o último total informado por cada produto.</p>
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

          <div id="receita-por-produto" className="scroll-mt-6 rounded-xl border border-border bg-card">
            <div className="border-b border-border p-5">
              <h2 className="font-semibold">Receita por produto</h2>
              <p className="text-sm text-muted-foreground">Últimos dados financeiros e status da fonte por produto</p>
            </div>
            <div className="divide-y divide-border">
              {priorityProducts.map(renderRevenueProduct)}
              {laterProducts.length > 0 && <>
                <h3 className="bg-muted px-4 py-3 text-sm font-semibold">Para depois</h3>
                {laterProducts.map(renderRevenueProduct)}
              </>}
              {!finance.products.length && <p className="p-4 text-sm text-muted-foreground">Nenhum produto disponível nesta consulta.</p>}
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
                  Calculada com os produtos que informaram receita e lucro estimado no último snapshot.
                </p>
              </>
            ) : (
              <>
                <p className="font-medium">Nenhum dado de margem disponível</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  O cálculo requer receita positiva e lucro estimado nos mesmos produtos.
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
