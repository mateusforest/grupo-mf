export const priorityProjects = [
  { slug: 'agenda', name: 'Agenda' },
  { slug: 'central-de-trading', name: 'Central Trading' },
  { slug: 'editormf', name: 'Editor MF' },
  { slug: 'eme', name: 'EME' },
  { slug: 'eme-select', name: 'EME Select' },
  { slug: 'eme-spatial', name: 'EME Spatial' },
  { slug: 'helpu-local', name: 'Helpu Local' },
  { slug: 'spatial-ai', name: 'Spatial AI' },
  { slug: 'travelpro', name: 'TravelPro' },
]

export const featuredIds = priorityProjects.map(product => product.slug)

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
  { id: 'agenda', reason: 'Validar a rotina de agendamento que a ferramenta atende.', source: '', material: 'Demonstração e fonte de dados a confirmar.' },
  { id: 'eme-spatial', reason: 'Tour demonstrável e escopo de piloto delimitável por empreendimento.', source: 'EME-Spatial', material: 'Apresentação navegável e renders.' },
  { id: 'eme-select', reason: 'Caso entregue que permite oferecer implantação a outras imobiliárias.', source: 'EME-select', material: 'Site e caso de implantação da identidade e do catálogo.' },
  { id: 'eme', reason: 'Catálogo e assessor IA para corretores.', source: '', material: 'Demonstração da plataforma a confirmar.' },
  { id: 'helpu-local', reason: 'Piloto com prestadores e empresas locais.', source: '', material: 'Diagnóstico operacional do marketplace.' },
  { id: 'travelpro', reason: 'Demonstração de cotação para agências de turismo.', source: '', material: 'Fluxo comercial de cotação.' },
  { id: 'editormf', reason: 'Permite vender um pacote de vídeos antes de comercializar o editor.', source: '', material: 'EditorMF: pastas marketing, projects e exports localizadas.' },
  { id: 'central-de-trading', reason: 'Ferramenta interna; validar comprador para o software e escopo de demonstração.', source: 'central-trading', material: 'Central local e pasta painel-graficos identificadas.' },
  { id: 'spatial-ai', reason: 'Ainda falta demonstrar um caso de uso e validar um comprador.', source: '', material: 'Repositório e demonstração próprios pendentes de identificação.' },
]

export const operationSteps = ['Preparar demonstração e materiais', 'Revisar oferta e mensagem de marketing', 'Qualificar comprador e registrar contato', 'Revisar métricas e próxima ação']
