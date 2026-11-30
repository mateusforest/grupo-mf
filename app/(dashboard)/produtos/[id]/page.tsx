import { ArrowLeft, Users, DollarSign, Sparkles, Activity } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { MetricCard } from '@/components/metric-card'
import { Button } from '@/components/ui/button'
import { getDashboardProductById } from '@/lib/mf-control/products'
import { getAuthenticatedUser } from '@/lib/auth/session'
import { readCentral } from '@/lib/central/server'
import { canUseTeamApi } from '@/lib/company/owner'

interface ProductDetailPageProps {
  params: Promise<{ id: string }>
}

function formatCurrency(value: number | null) {
  if (value === null) return '—'

  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value)
}

function formatNumber(value: number | null) {
  if (value === null) return '—'

  return new Intl.NumberFormat('pt-BR').format(value)
}

function formatDate(value: string | null) {
  if (!value) return 'Produto cadastrado. Aguardando integração.'

  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'full',
    timeStyle: 'short',
  }).format(new Date(value))
}

export default async function ProductDetailPage({ params }: ProductDetailPageProps) {
  const { id } = await params
  const product = await getDashboardProductById(id)

  if (!product) {
    notFound()
  }

  const user = await getAuthenticatedUser()
  const central = user && await readCentral(user.id).catch(() => undefined)
  const project = central?.projects.find(p => p.id === product.slug && !p.archivedDevelopment)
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
        <Link href={'/financeiro#produto-' + product.slug} className="text-sm underline">Abrir no Financeiro</Link>
        <p className="mt-1 text-muted-foreground">
          {product.description || 'Sem descrição disponível.'}
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Status: {product.status} · Última sincronização: {formatDate(product.lastSyncAt)}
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
        <MetricCard title="Receita Total" value={formatCurrency(product.revenue)} icon={<DollarSign className="size-5" />} />
        <MetricCard title="MRR" value={formatCurrency(product.mrr)} icon={<Activity className="size-5" />} />
        <MetricCard title="Clientes" value={formatNumber(product.activeCustomers)} icon={<Users className="size-5" />} />
        <MetricCard title="Consumo IA" value={formatNumber(product.aiTokens)} icon={<Sparkles className="size-5" />} />
      </div>

      <div className="rounded-xl border border-border bg-card p-8 text-center">
        {product.hasSnapshot ? (
          <>
            <p className="font-medium">Dados reais conectados para este produto</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Receita, MRR, clientes ativos e consumo de IA estão sendo lidos do snapshot mais recente.
            </p>
          </>
        ) : (
          <>
            <p className="font-medium">Produto cadastrado. Aguardando integração.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              O produto já existe no MF Control Center, mas ainda não recebeu dados operacionais reais.
            </p>
          </>
        )}
      </div>
    </div>
  )
}
