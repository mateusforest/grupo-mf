// Produtos que o Grupo MF está vendendo agora. A ordem é a do estudo de mercado:
// primeiro o que traz caixa mais cedo. O que sai daqui vai para "Para depois".
export const priorityProjects = [
  { slug: 'eme-select', name: 'EME Select' },
  { slug: 'eme-spatial', name: 'EME Spatial' },
  { slug: 'atenda', name: 'Atenda' },
  { slug: 'eme', name: 'EME' },
  { slug: 'helpu-local', name: 'Helpu Local' },
  { slug: 'pingou', name: 'Pingou' },
  { slug: 'spatial-pomar', name: 'Pomar' },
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
  { id: 'eme-select', reason: 'Venda de imóveis de alto valor e caso entregue para oferecer implantação a outras imobiliárias.', source: 'EME-select', material: 'Site, catálogo e caso de implantação.' },
  { id: 'eme-spatial', reason: 'Tour demonstrável e escopo de piloto delimitável por empreendimento.', source: 'EME-Spatial', material: 'Apresentação navegável e renders.' },
  { id: 'atenda', reason: 'Atendimento no WhatsApp para empresas com alto volume de mensagens.', source: '', material: 'Demonstração ao vivo do Dot respondendo.' },
  { id: 'eme', reason: 'Catálogo e assessor IA para corretores.', source: '', material: 'Demonstração da plataforma.' },
  { id: 'helpu-local', reason: 'Piloto com prestadores e empresas locais.', source: '', material: 'Vitrine publicada e diagnóstico do marketplace.' },
  { id: 'pingou', reason: 'Caderno de fiado no celular para o pequeno comércio.', source: '', material: 'Aplicativo publicado no modo gratuito.' },
  { id: 'spatial-pomar', reason: 'Piloto offline de gestão de pomar.', source: '', material: 'Piloto publicado, sem contas nem alertas.' },
  { id: 'travelpro', reason: 'Demonstração de cotação para agências de turismo.', source: '', material: 'Fluxo comercial de cotação.' },
]

export const operationSteps = ['Preparar demonstração e materiais', 'Revisar oferta e mensagem de marketing', 'Qualificar comprador e registrar contato', 'Revisar métricas e próxima ação']
