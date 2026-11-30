import { formatFinanceCurrency, formatFinanceDate } from './atenda-stripe-card'
import type { OperationalReport } from '@/lib/mf-control/integrations-config'

const formatCents = (cents: number) => formatFinanceCurrency(cents / 100)

export function ProductSourceAmounts({ spatial, helpu }: {
  spatial?: OperationalReport | null
  helpu?: OperationalReport | null
}) {
  const spatialCost = spatial?.metrics.spatialEstimatedCostCents
  const spatialInvestment = spatial?.metrics.spatialPlannedInvestmentCents
  const listingCount = helpu?.metrics.publishedPricedListings
  const minimumPrice = helpu?.metrics.publishedListingMinPriceCents
  const maximumPrice = helpu?.metrics.publishedListingMaxPriceCents

  return <section aria-labelledby="source-amounts-title" className="min-w-0 rounded-2xl border bg-card p-5 shadow-card sm:p-6">
    <h2 id="source-amounts-title" className="text-lg font-semibold">Orçamentos e preços de catálogo</h2>
    <div className="mt-4 grid gap-4 xl:grid-cols-2">
      <article className="min-w-0 rounded-xl border bg-muted p-4">
        <h3 className="font-semibold">EME Spatial</h3>
        {spatial && (spatialCost !== undefined || spatialInvestment !== undefined) ? <>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2">
            {spatialCost !== undefined && <div>
              <dt className="text-sm text-muted-foreground">Custo estimado do último projeto</dt>
              <dd id="spatial-estimated-cost" className="mt-1 break-words text-xl font-semibold tabular-nums">{formatCents(spatialCost)}</dd>
            </div>}
            {spatialInvestment !== undefined && <div>
              <dt className="text-sm text-muted-foreground">Investimento planejado na plataforma</dt>
              <dd id="spatial-planned-investment" className="mt-1 break-words text-xl font-semibold tabular-nums">{formatCents(spatialInvestment)}</dd>
            </div>}
          </dl>
          <p className="mt-3 text-xs text-muted-foreground">Coleta em <time dateTime={spatial.capturedAt}>{formatFinanceDate(spatial.capturedAt)}</time></p>
        </> : <p className="mt-3 text-sm text-muted-foreground">Sem valores de planejamento no último relatório.</p>}
      </article>
      <article className="min-w-0 rounded-xl border bg-muted p-4">
        <h3 className="font-semibold">Helpu Local</h3>
        {helpu && listingCount !== undefined ? <>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-muted-foreground">Anúncios publicados com preço</dt>
              <dd id="helpu-priced-listings" className="mt-1 text-xl font-semibold tabular-nums">{listingCount.toLocaleString('pt-BR')}</dd>
            </div>
            {minimumPrice !== undefined && maximumPrice !== undefined && <div>
              <dt className="text-sm text-muted-foreground">{minimumPrice === maximumPrice ? 'Preço anunciado' : 'Faixa de preços anunciados'}</dt>
              <dd id="helpu-listing-price" className="mt-1 break-words text-xl font-semibold tabular-nums">
                {minimumPrice === maximumPrice ? formatCents(minimumPrice) : `${formatCents(minimumPrice)} a ${formatCents(maximumPrice)}`}
              </dd>
            </div>}
          </dl>
          <p className="mt-3 text-xs text-muted-foreground">Coleta em <time dateTime={helpu.capturedAt}>{formatFinanceDate(helpu.capturedAt)}</time></p>
        </> : <p className="mt-3 text-sm text-muted-foreground">Sem preços de catálogo no último relatório.</p>}
      </article>
    </div>
  </section>
}
