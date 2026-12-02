import { portfolioProducts, productHref } from '@/lib/public-products'

export const areas = ['Todos', 'Negócios', 'Imóveis', 'Turismo', 'Experiências', 'Agro'] as const
export type Area = (typeof areas)[number]

export type DirectoryProject = {
  id: string
  name: string
  area: Exclude<Area, 'Todos'>
  summary: string
  href: string
  logo?: string
  status?: string
}

const productAreas: Record<string, DirectoryProject['area']> = {
  atenda: 'Negócios', 'helpu-local': 'Negócios', pingou: 'Negócios', eme: 'Imóveis',
  'eme-spatial': 'Imóveis', travelpro: 'Turismo', travelmatch: 'Turismo', vuei: 'Turismo',
}

const summaries: Record<string, string> = {
  eme: 'Imóveis, contatos e oportunidades do corretor.',
  travelpro: 'Gestão e cotações para agências de viagem.',
  travelmatch: 'Um ponto de encontro entre viajantes e agências.',
  vuei: 'O roteiro e as informações da viagem em um link.',
  'eme-spatial': 'Percorra projetos de arquitetura em 3D pelo navegador.',
}

export const directory: DirectoryProject[] = [
  ...portfolioProducts.map(product => ({
    id: product.id, name: product.name, area: productAreas[product.id],
    summary: summaries[product.id] ?? product.description,
    href: productHref(product.id), logo: product.logo,
  })),
  { id: 'faro', name: 'Faro', area: 'Negócios', summary: 'Mesa comercial para acompanhar oportunidades e próximos contatos.', href: '/faro', status: 'Acesso com conta' },
  { id: 'trato', name: 'Trato', area: 'Negócios', summary: 'Catálogo de anúncios e convites para intermediar vendas.', href: '/trato', status: 'Em desenvolvimento' },
  { id: 'pomar', name: 'Pomar', area: 'Agro', summary: 'Talhões, imagens de satélite e vistorias de campo.', href: 'https://eme-spatial-pomar.vercel.app/', status: 'Piloto' },
  { id: 'zupresa', name: 'Zupresa', area: 'Experiências', summary: 'Uma mensagem vira um jogo de desafios para compartilhar.', href: 'https://zupresa.higgsfield.app' },
]
