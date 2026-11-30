export const priorityProjects = [
  { slug: 'atenda', name: 'Atenda' },
  { slug: 'central-de-trading', name: 'Central Trading' },
  { slug: 'editormf', name: 'Editor MF' },
  { slug: 'eme', name: 'EME' },
  { slug: 'eme-select', name: 'EME Select' },
  { slug: 'eme-spatial', name: 'EME Spatial' },
  { slug: 'helpu-local', name: 'Helpu Local' },
  { slug: 'travelpro', name: 'TravelPro' },
]

export const featuredIds = priorityProjects.map(product => product.slug)

export const canonicalPortfolioId = (slug: string) => slug === 'spatial-ai' ? 'eme-spatial' : slug

export const financialPriorityIds = ['atenda', 'eme', 'eme-spatial', 'eme-select', 'helpu-local', 'travelpro'] as const
export const operationalOnly: Record<string, string> = {
  editormf: 'Ferramenta interna de marketing. Fora da fila de integração financeira.',
  'central-de-trading': 'Ainda em validação. Fora da fila de integração financeira.',
}
export const financialDataNotes: Record<string, string> = {
  atenda: 'Stripe: pagamentos de fatura separados de receita recorrente e caixa reservado.',
  eme: 'Assinaturas citadas, mas ainda sem quantidade ou valor validado na origem.',
  'eme-spatial': 'Spatial reúne os modelos de M Spatial e Spatial IA. Preço e recebimentos ainda dependem de fonte comercial.',
  'eme-select': 'Imobiliária com participação societária. O faturamento da operação não é o valor disponível ao sócio.',
  'helpu-local': 'Indicadores do marketplace não equivalem a vendas pagas.',
  travelpro: 'A fonte financeira é por agência. Ainda falta um agregado da operação, sem dados de clientes.',
}

export function orderPortfolio<T>(rows: T[], slug: (row: T) => string): T[] {
  return [...featuredIds.flatMap(id => rows.filter(row => slug(row) === id)),
    ...rows.filter(row => !featuredIds.includes(slug(row)))]
}

export function dashboardCatalog<T extends {slug: string}>(rows: T[]) {
  const missing = priorityProjects.filter(p => !rows.some(row => row.slug === p.slug)).map(p => ({
    ...p, id: p.slug, status: 'development', description: null,
  }))
  return orderPortfolio([...rows, ...missing], row => row.slug)
}

export const commercialPriority = [
  { id: 'atenda', reason: 'Validar uma conversa real de teste e o repasse para a equipe.', source: 'atenda', material: 'Portal, QR do WhatsApp e checkout.' },
  { id: 'eme-spatial', reason: 'Tour demonstrável e escopo de piloto delimitável por empreendimento.', source: 'EME-Spatial', material: 'Apresentação navegável e renders.' },
  { id: 'eme-select', reason: 'Caso entregue que permite oferecer implantação a outras imobiliárias.', source: 'EME-select', material: 'Site e caso de implantação da identidade e do catálogo.' },
  { id: 'eme', reason: 'Catálogo e assessor IA para corretores.', source: '', material: 'Demonstração da plataforma a confirmar.' },
  { id: 'helpu-local', reason: 'Piloto com prestadores e empresas locais.', source: '', material: 'Diagnóstico operacional do marketplace.' },
  { id: 'travelpro', reason: 'Demonstração de cotação para agências de turismo.', source: '', material: 'Fluxo comercial de cotação.' },
  { id: 'editormf', reason: 'Permite vender um pacote de vídeos antes de comercializar o editor.', source: '', material: 'EditorMF: pastas marketing, projects e exports localizadas.' },
  { id: 'central-de-trading', reason: 'Ferramenta interna; validar comprador para o software e escopo de demonstração.', source: 'central-trading', material: 'Central local e pasta painel-graficos identificadas.' },
]

export const operationSteps = ['Preparar demonstração e materiais', 'Revisar oferta e mensagem de marketing', 'Qualificar comprador e registrar contato', 'Revisar métricas e próxima ação']
