import { ArrowLeft, Users, DollarSign, Sparkles, Activity } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { MetricCard } from '@/components/metric-card'
import { Button } from '@/components/ui/button'
import { getDashboardProductById } from '@/lib/mf-control/products'
import { getAuthenticatedUser } from '@/lib/auth/session'
import { readCentral } from '@/lib/central/server'
import { canUseCommercialCenter, canUseTeamApi } from '@/lib/company/owner'
import { getProjectIntegrations } from '@/lib/mf-control/integrations'
import { describeFinanceSource } from '@/lib/mf-control/finance-source'
import { FinanceSourceStatus } from '@/components/finance/finance-source-status'
import { formatFinanceCurrency as formatCurrency } from '@/components/finance/atenda-stripe-card'

interface ProductDetailPageProps {
  params: Promise<{ id: string }>
}

function formatNumber(value: number | null) {
  if (value === null) return '—'

  return new Intl.NumberFormat('pt-BR').format(value)
}

export default async function ProductDetailPage({ params }: ProductDetailPageProps) {
  const { id } = await params
  const product = await getDashboardProductById(id)

  if (!product) {
    notFound()
  }

  const [user, integrations] = await Promise.all([
    getAuthenticatedUser(), getProjectIntegrations([product.slug]).catch(() => null),
  ])
  const central = user && await readCentral(user.id).catch(() => undefined)
  const project = central?.projects.find(p => p.id === product.slug && !p.archivedDevelopment)
  const financeSource = describeFinanceSource(product, integrations?.[0], integrations === null)
  return (
    <div className="space-y-6">
      <Link href="/produtos">
        <Button variant="ghost" size="sm" className="gap-2">
          <ArrowLeft className="size-4" />
          Voltar para Produtos
        </Button>
      </Link>

      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{product.name}</h1>
        <Link href={product.slug === 'atenda' && canUseCommercialCenter(user?.id)
          ? '/financeiro#atenda-stripe' : '/financeiro#produto-' + product.slug} className="text-sm underline">Abrir no Financeiro</Link>
        <p className="mt-1 text-muted-foreground">
          {product.description || 'Sem descrição disponível.'}
        </p>
      </div>

      {central === undefined && <p role="status">Não foi possível carregar a ficha comercial nesta consulta.</p>}
      {project && <section className="rounded-xl border bg-card p-5">
        <h2 className="mb-4 text-lg font-semibold">Ficha comercial</h2>
        <dl className="grid gap-4 md:grid-cols-3">
          {[['O que vender', project.offer], ['Para quem', project.buyer], ['Próximo passo', project.nextAction]].map(([label, value]) =>
            <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1">{value}</dd></div>)}
        </dl>
        <div className="mt-4 flex flex-wrap gap-4 text-sm font-medium underline">
          <Link href={'/clientes?projeto=' + project.id + '#prospeccao'}>Trabalhar contatos</Link>
          {canUseTeamApi(user?.id) && <Link href={'/empresa/equipe?projeto=' + project.id}>Abrir projeto com Claude e Codex</Link>}
          <Link href={'/central?projeto=' + project.id}>Editar ficha comercial</Link>
        </div>
      </section>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard title={financeSource.revenueLabel} value={formatCurrency(financeSource.revenue)} icon={<DollarSign className="size-5" />} />
        <MetricCard title="MRR" value={formatCurrency(product.mrr)} icon={<Activity className="size-5" />} />
        <MetricCard title="Clientes" value={formatNumber(product.activeCustomers)} icon={<Users className="size-5" />} />
        <MetricCard title="Consumo IA" value={formatNumber(product.aiTokens)} icon={<Sparkles className="size-5" />} />
      </div>

      <section className="space-y-3 rounded-xl border border-border bg-card p-5">
        <h2 className="font-semibold">Fonte financeira</h2>
        <FinanceSourceStatus info={financeSource} />
        {financeSource.nextStep && <p className="text-sm text-muted-foreground">{financeSource.nextStep}</p>}
      </section>
    </div>
  )
}
