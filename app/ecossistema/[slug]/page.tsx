import type { Metadata } from 'next'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import { ChevronRight, Download } from 'lucide-react'
import { EditorialPage } from '@/components/landing/editorial-page'
import { ProjectDetails, ProjectHero } from '@/components/landing/project-presentation'
import { developmentProducts, portfolioProducts, productHref, publicProducts } from '@/lib/public-products'
import { whatsappUrl } from '@/lib/public-contact/whatsapp'

type Props = { params: Promise<{ slug: string }> }

export function generateStaticParams() {
  return publicProducts.map(product => ({ slug: product.id }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const product = publicProducts.find(item => item.id === slug)
  if (!product) return { title: 'Produto não encontrado | Grupo MF' }
  return {
    title: [product.name, product.inDevelopment && product.status, 'Grupo MF'].filter(Boolean).join(' | '),
    description: product.description,
    alternates: { canonical: `https://www.groupmf.com.br${productHref(slug)}` },
  }
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params
  const product = publicProducts.find(item => item.id === slug)
  if (!product) notFound()

  const collection = product.inDevelopment ? developmentProducts : portfolioProducts
  const next = collection[(collection.indexOf(product) + 1) % collection.length]
  const back = product.inDevelopment
    ? { href: '/mf-labs#pesquisas', label: 'Projetos do MF Labs' }
    : { href: '/#produtos', label: 'Portfólio do grupo' }
  const destination = product.externalUrl ?? whatsappUrl(`Olá! Gostaria de conhecer melhor o ${product.name}, produto do Grupo MF.`)
  const opensNewTab = !destination.startsWith('/')

  return (
    <EditorialPage>
      <ProjectHero {...product} back={back}>
        <div className="mf-opening-actions">
          {product.download ? (
            <a className="mf-action-primary" href={product.download.href} download>
              {product.download.label}<Download size={17} aria-hidden="true" />
            </a>
          ) : (
            <a className="mf-action-primary" href={destination}
              target={opensNewTab ? '_blank' : undefined} rel={opensNewTab ? 'noopener noreferrer' : undefined}>
              {product.externalUrl ? `Acessar ${product.name}` : 'Conversar sobre o projeto'}
            </a>
          )}
          <a className="mf-action-quiet" href="#proposta">Conhecer a proposta</a>
        </div>
        {product.download && <p className="mf-download-caption">{product.download.note}</p>}
        {product.notice && <p className="mf-project-advisory">{product.notice}</p>}
      </ProjectHero>
      <ProjectDetails title="A proposta." introduction={product.introduction} audience={product.audience} items={product.capabilities} />
      <section className="mf-project-next" aria-labelledby="next-title">
        <div className="mf-container mf-project-next-grid">
          <h2 id="next-title">Continue explorando.</h2>
          <a className="mf-project-next-link" href={productHref(next.id)}>
            <Image src={next.logo} alt="" width={52} height={52} />
            <div><small>{next.category}</small><strong>{next.name}</strong></div>
            <ChevronRight size={22} aria-hidden="true" />
          </a>
        </div>
      </section>
    </EditorialPage>
  )
}
