import type { ProjectIntegration } from './integrations'

const nextSteps: Record<string, string> = {
  agenda: 'Identificar onde Minha Agenda registra pagamentos e assinaturas.',
  atenda: 'Conferir as assinaturas pagas no relatório do Atenda.',
  pingou: 'Informar a chave Pix e os dados da empresa para cobrar o Pro.',
  'spatial-pomar': 'Definir preço e forma de cobrança do piloto.',
  'central-de-trading': 'Identificar cobranças pelo software ou repasses efetivamente recebidos.',
  editormf: 'Vincular os pagamentos dos serviços de edição a uma fonte financeira.',
  eme: 'Identificar a cobrança do EME na ficha própria do produto.',
  'eme-select': 'Validar a conciliação dos recebimentos com o financeiro da origem.',
  'eme-spatial': 'Vincular faturas ou recebimentos aos projetos 3D.',
  'helpu-local': 'Identificar a fonte de pedidos pagos ou comissões do marketplace.',
  'spatial-ai': 'Identificar a fonte de cobrança da ferramenta de visão.',
  zupresa: 'Colocar o token do Mercado Pago na Vercel do Zupresa e abrir a venda do Premium.',
  travelpro: 'Identificar a fonte de pagamentos e assinaturas das agências.',
}

export function describeFinanceSource(
  product: { slug: string; revenue: number | null; lastSyncAt: string | null; hasSnapshot: boolean },
  integration: ProjectIntegration | undefined,
  unavailable = false,
  now = Date.now(),
) {
  const report = integration?.report
  const metrics = report?.metrics
  const recognized = metrics?.recognizedRevenueCents
  const monthly = metrics?.recognizedRevenueMonthCents
  const reference = metrics?.spatialEstimatedCostCents !== undefined ||
    metrics?.spatialPlannedInvestmentCents !== undefined || metrics?.publishedListingMinPriceCents !== undefined
  const usesReport = Boolean(report && (recognized !== undefined || !product.hasSnapshot))

  let label = 'Fonte financeira pendente'
  let tone: 'confirmed' | 'neutral' | 'attention' = 'neutral'
  let capturedAt: string | null = null
  if (usesReport && report) {
    label = recognized !== undefined ? 'Receita reconhecida' : reference ? 'Valores de referência' : 'Relatório operacional'
    tone = recognized !== undefined ? 'confirmed' : 'neutral'
    capturedAt = report.capturedAt
  } else if (product.hasSnapshot) {
    label = 'Snapshot financeiro'
    capturedAt = product.lastSyncAt
    tone = 'confirmed'
  } else if (unavailable) {
    label = 'Consulta indisponível'
    tone = 'attention'
  }

  const time = capturedAt ? Date.parse(capturedAt) : NaN
  const expectedLimit = integration?.mode === 'local' ? 20 : 45
  const stale = usesReport && Number.isFinite(time) && now - time > expectedLimit * 60_000

  return {
    label, tone, stale,
    capturedAt: Number.isFinite(time) ? capturedAt : null,
    source: usesReport ? report?.source : undefined,
    revenue: recognized === undefined ? product.revenue : recognized / 100,
    revenueLabel: recognized === undefined ? 'Receita do snapshot' : 'Receita reconhecida · acumulada',
    monthly: monthly === undefined ? null : monthly / 100,
    nextStep: nextSteps[product.slug],
  }
}
