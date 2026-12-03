import type { Metadata } from 'next'
import Image from 'next/image'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import { EditorialPage } from '@/components/landing/editorial-page'
import { HeroArtwork } from '@/components/landing/hero-artwork'
import { MfLabsSubmissionFlow } from '@/components/mf-labs/submission-flow'
import { developmentProducts, productHref } from '@/lib/public-products'
import '@/components/landing/project-pages.css'

export const metadata: Metadata = {
  title: 'MF Labs | Grupo MF',
  description: 'Conheça os projetos do laboratório de inovação do Grupo MF e apresente sua ideia à equipe.',
  alternates: { canonical: 'https://www.groupmf.com.br/mf-labs' },
}

const approach = [
  { title: 'Entender o problema', description: 'Quem convive com ele e como resolve a situação hoje?' },
  { title: 'Explorar caminhos', description: 'O que você já pensou, testou ou colocou nas mãos de alguém?' },
  { title: 'Definir o próximo passo', description: 'Que hipótese vale investigar com o laboratório?' },
]

export default function MfLabsPage() {
  return (
    <EditorialPage>
      <section className="mf-opening mf-laboratory-opening" aria-labelledby="lab-title">
        <div className="mf-container">
          <a className="mf-project-back" href="/"><ArrowLeft size={16} aria-hidden="true" />Grupo MF</a>
          <div className="mf-opening-stage">
            <div className="mf-opening-copy">
              <p className="mf-kicker"><i aria-hidden="true" />Pesquisa e desenvolvimento</p>
              <h1 id="lab-title">MF Labs.</h1>
              <p className="mf-project-headline">Uma ideia. Um próximo passo.</p>
              <p className="mf-opening-intro">No laboratório do Grupo MF, investigamos problemas, testamos hipóteses e construímos as primeiras versões de novos produtos.</p>
              <div className="mf-opening-actions">
                <a className="mf-action-primary" href="#apresentar">Apresentar uma ideia</a>
                <a className="mf-action-quiet" href="#pesquisas">Explorar projetos</a>
              </div>
            </div>
            <HeroArtwork src="/editorial/lentes-mf-labs.webp" />
          </div>
        </div>
      </section>
      <section id="pesquisas" className="mf-research" aria-labelledby="research-title">
        <div className="mf-container">
          <div className="mf-editorial-heading">
            <div>
              <p className="mf-kicker"><i aria-hidden="true" />Dentro do laboratório</p>
              <h2 id="research-title">Projetos em pesquisa.</h2>
            </div>
            <p>Explore cada iniciativa e veja em que etapa ela está.</p>
          </div>
          <div className="mf-research-grid">
            {developmentProducts.map(product => (
              <a className="mf-research-card" href={productHref(product.id)} key={product.id}>
                <div className="mf-project-plate" data-project={product.id} aria-hidden="true">
                  <Image className="mf-project-symbol" src={product.logo} alt="" width={360} height={360} sizes="(max-width: 760px) 48vw, 18vw" />
                </div>
                <div className="mf-research-meta">
                  <div><small>{product.status}</small><h3>{product.name}</h3></div>
                  <ChevronRight size={21} aria-hidden="true" />
                </div>
                <p>{product.labSummary ?? product.description}</p>
              </a>
            ))}
          </div>
        </div>
      </section>
      <section id="apresentar" className="mf-lab-feature mf-lab-intake" aria-labelledby="intake-title">
        <div className="mf-container mf-lab-layout">
          <div className="mf-lab-story">
            <p className="mf-kicker"><i aria-hidden="true" />Apresente seu projeto</p>
            <h2 id="intake-title">O que você<br />quer criar?</h2>
            <p>Conte o que você quer resolver e para quem. Uma ideia inicial, um protótipo ou um produto em uso podem ser o ponto de partida.</p>
            <ol className="mf-lab-steps">
              {approach.map(step => <li key={step.title}><h3>{step.title}</h3><p>{step.description}</p></li>)}
            </ol>
          </div>
          <div className="mf-intake-form"><MfLabsSubmissionFlow /></div>
        </div>
      </section>
    </EditorialPage>
  )
}
