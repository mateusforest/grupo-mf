export const LOCAL_METRICS = {
  'central-de-trading': {
    sessions: 'Sessões recentes (até 200)', runningSessions: 'Sessões em andamento', backtests: 'Backtests nas sessões recentes',
    replays: 'Replays nas sessões recentes', researchRules: 'Regras no placar', localSkills: 'Skills disponíveis',
    localAgents: 'Agentes locais', localEnvs: 'Ambientes Python', localRepos: 'Repositórios locais',
  },
  editormf: {
    videoProjects: 'Projetos de edição', brands: 'Marcas', posts: 'Peças no calendário',
    postsReview: 'Peças aguardando aprovação', publishedPosts: 'Peças publicadas', marketingLeads: 'Leads de marketing',
  },
} as const

export const INTEGRATED_PROJECTS = [
  { slug: 'atenda', name: 'Atenda', url: 'https://atendadot.com/', mode: 'live', note: 'Sonda da API de autenticação e do armazenamento privado do Atenda.', report: 'https://atendadot.com/api/grupo-mf/relatorio' },
  {
    slug: 'eme',
    name: 'EME',
    url: 'https://www.meueme.com/',
    mode: 'live',
    note: 'Corretores, imóveis e assinaturas pela API de relatório do EME.',
    report: 'https://www.meueme.com/api/grupo-mf/relatorio',
  },
  {
    slug: 'pingou',
    name: 'Pingou',
    url: 'https://pingou-six.vercel.app/',
    mode: 'live',
    note: 'Os dados dos comerciantes ficam no celular. O servidor só conta avisos e conexões.',
    report: 'https://pingou-six.vercel.app/api/grupo-mf/relatorio',
  },
  {
    slug: 'zupresa',
    name: 'Zupresa',
    url: 'https://zupresa.higgsfield.app/',
    mode: 'live',
    note: 'Vendas e receita do Premium pelo Mercado Pago. As surpresas ficam no próprio link, sem servidor.',
    report: 'https://zupresa.vercel.app/api/grupo-mf/relatorio',
  },
  { slug: 'central-de-trading', name: 'Central Trading', url: null, mode: 'local', note: 'Sessões, pesquisa e ferramentas da estação de trading.' },
  { slug: 'editormf', name: 'Editor MF', url: null, mode: 'local', note: 'Edição, calendário editorial e captação na estação de marketing.' },
  {
    slug: 'eme-select',
    name: 'EME Select',
    url: 'https://www.emeselect.com/',
    mode: 'live',
    note: 'Leads, visitas e registros operacionais no Supabase.',
    report: 'https://www.emeselect.com/api/grupo-mf/relatorio',
  },
  {
    slug: 'eme-spatial',
    name: 'EME Spatial',
    url: 'https://www.emespatial.com/',
    mode: 'live',
    note: 'Site público verificado. Desde 04/12 o Spatial tem banco próprio, que ainda não envia números ao portal.',
  },
  {
    slug: 'spatial-pomar',
    name: 'Pomar',
    url: 'https://eme-spatial-pomar.vercel.app/',
    mode: 'live',
    note: 'Ferramenta do Spatial para vistoria de pomar. Desde 04/12 usa o banco do Spatial; os dados de campo ficam no aparelho.',
  },
  {
    slug: 'travelpro',
    name: 'TravelPro',
    url: 'https://www.usetravelpro.com/',
    mode: 'live',
    note: 'Agências, atividade e lançamentos financeiros pela API de relatório do TravelPro.',
    report: 'https://www.usetravelpro.com/api/grupo-mf/relatorio',
  },
  {
    slug: 'helpu',
    name: 'Helpu',
    url: 'https://helpu-seven.vercel.app/',
    mode: 'live',
    note: 'Disponibilidade conectada. Indicadores comerciais aguardam exportador.',
  },
  {
    slug: 'helpu-local',
    name: 'Helpu Local',
    url: 'https://helpulocal.com/',
    mode: 'live',
    note: 'Contas, empresas e cadastros do marketplace no Supabase.',
    report: 'https://helpulocal.com/api/grupo-mf/relatorio',
  },
  {
    slug: 'cuidelo',
    name: 'Cuidelo',
    url: 'https://cuidelo.vercel.app/',
    mode: 'demo',
    note: 'Demonstração de saúde. Nenhum dado clínico é coletado.',
  },
  {
    slug: 'civu',
    name: 'Civu',
    url: null,
    mode: 'local',
    note: 'Sem endereço publicado. Dados da demonstração ficam no navegador.',
  },
  {
    slug: 'civu-prototipo',
    name: 'Civu Protótipo',
    url: 'https://civu-prototipo.vercel.app/',
    mode: 'demo',
    note: 'Protótipo municipal. Registros demonstrativos não são receita real.',
  },
  {
    slug: 'gonvi',
    name: 'Gonvi',
    url: 'https://gonvi.vercel.app/',
    mode: 'demo',
    note: 'Protótipo de supermercado. Operações e pagamentos simulados.',
  },
  {
    slug: 'tramora',
    name: 'Tramora',
    url: 'https://tramora-psi.vercel.app/',
    mode: 'demo',
    note: 'Operação de lavanderia em desenvolvimento.',
  },
  {
    slug: 'estavia',
    name: 'Estavia',
    url: 'https://estavia-nine.vercel.app/',
    mode: 'demo',
    note: 'Operação hoteleira em desenvolvimento.',
  },
  {
    slug: 'passeo',
    name: 'Passeo',
    url: 'https://passeo-six.vercel.app/',
    mode: 'demo',
    note: 'Operação de restaurante em desenvolvimento.',
  },
  {
    slug: 'vitriva',
    name: 'Vitriva',
    url: 'https://vitriva-mu.vercel.app/',
    mode: 'demo',
    note: 'Operação de varejo em desenvolvimento.',
  },
  {
    slug: 'zelumi',
    name: 'Zelumi',
    url: 'https://zelumi-pet.vercel.app/',
    mode: 'demo',
    note: 'Operação pet em desenvolvimento.',
  },
  {
    slug: 'ritmora',
    name: 'Ritmora',
    url: 'https://ritmora.vercel.app/',
    mode: 'demo',
    note: 'Operação de academia em desenvolvimento.',
  },
  {
    slug: 'octiva',
    name: 'Octiva',
    url: 'https://octiva-lovat.vercel.app/',
    mode: 'local',
    note: 'Unidade demonstrativa; operações salvas somente no navegador.',
  },
  {
    slug: 'vagora',
    name: 'Vagora',
    url: 'https://vagora-seven.vercel.app/',
    mode: 'local',
    note: 'Estacionamento demonstrativo; operações salvas somente no navegador.',
  },
] as const

export const METRIC_LABELS: Record<string, string> = {
  recognizedRevenueCents: 'Receita bruta reconhecida · acumulada',
  recognizedRevenueMonthCents: 'Receita bruta reconhecida · mês atual',
  leads: 'Leads cadastrados',
  leads30d: 'Novos leads · 30 dias',
  visits30d: 'Visitas · 30 dias',
  pageViews30d: 'Páginas vistas · 30 dias',
  spatialProjects: 'Projetos 3D cadastrados',
  spatialEstimatedCostCents: 'Custo estimado do projeto 3D mais recente',
  spatialPlannedInvestmentCents: 'Investimento planejado na plataforma',
  publishedPricedListings: 'Anúncios publicados com preço',
  publishedListingMinPriceCents: 'Menor preço anunciado',
  publishedListingMaxPriceCents: 'Maior preço anunciado',
  ...LOCAL_METRICS['central-de-trading'],
  ...LOCAL_METRICS.editormf,
  accounts: 'Contas cadastradas',
  companies: 'Empresas cadastradas',
  records: 'Registros no marketplace',
  aiRuns: 'Execuções de IA registradas',
  financeEntries: 'Lançamentos financeiros cadastrados',
  activeCompanies30d: 'Empresas com atividade · 30 dias',
  activeAccounts30d: 'Contas que entraram · 30 dias',
  newAccounts30d: 'Contas novas · 30 dias',
  activeSubscriptions: 'Assinaturas ativas',
  mrrCents: 'Receita recorrente mensal (preço de tabela)',
  paidInvoices: 'Faturas pagas',
  aiOutputTokensMonth: 'Tokens de IA gerados · mês atual',
  switchRequests: 'Pedidos recebidos no Switch',
  publishedCompanies: 'Páginas publicadas na vitrine',
  whatsappClicks30d: 'Cliques no WhatsApp · 30 dias',
  alertDevices: 'Aparelhos com aviso diário',
  mercadoPagoLinks: 'Cadernos ligados ao Mercado Pago (beta)',
  leadsWon: 'Leads ganhos',
  properties: 'Imóveis cadastrados',
  publishedProperties: 'Imóveis publicados',
  aiRuns30d: 'Operações de IA · 30 dias',
  extraPackagesRevenueCents: 'Receita de pacotes extras · acumulada',
  extraPackagesRevenueMonthCents: 'Receita de pacotes extras · mês atual',
}

export interface OperationalReport {
  version: 1
  source: string
  capturedAt: string
  metrics: Record<string, number>
}

export function parseOperationalReport(
  value: unknown,
): OperationalReport | null {
  if (!value || typeof value !== 'object') return null
  const v = value as Record<string, unknown>
  if (
    v.version !== 1 ||
    typeof v.source !== 'string' ||
    v.source.length > 100 ||
    typeof v.capturedAt !== 'string'
  )
    return null
  const time = Date.parse(v.capturedAt)
  if (
    !Number.isFinite(time) ||
    time > Date.now() + 300_000 ||
    time < Date.now() - 86_400_000
  )
    return null
  if (!v.metrics || typeof v.metrics !== 'object' || Array.isArray(v.metrics))
    return null
  const metrics: Record<string, number> = {}
  for (const [key, n] of Object.entries(v.metrics)) {
    if (
      !Object.hasOwn(METRIC_LABELS, key) ||
      typeof n !== 'number' ||
      !Number.isSafeInteger(n) ||
      (n < 0 && !key.startsWith('recognizedRevenue'))
    )
      return null
    metrics[key] = n
  }
  if (!Object.keys(metrics).length) return null
  return {
    version: 1,
    source: v.source,
    capturedAt: new Date(time).toISOString(),
    metrics,
  }
}
