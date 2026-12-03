import type { Metadata } from 'next'
import { EditorialPage } from '@/components/landing/editorial-page'
import { ProjectDetails, ProjectHero } from '@/components/landing/project-presentation'
import { selectProject } from '@/lib/public-products'

export const metadata: Metadata = {
  title: 'EME Select — projeto em parceria | Grupo MF',
  description: 'Conheça o trabalho do Grupo MF na identidade visual, tecnologia, site e operação digital da EME Select, empresa imobiliária independente e parceira.',
  alternates: { canonical: 'https://www.groupmf.com.br/projetos/eme-select' },
}

export default function EmeSelectProjectPage() {
  return (
    <EditorialPage>
      <ProjectHero id={selectProject.id} name={selectProject.name} logo={selectProject.logo}
        category="Projeto em parceria" headline={selectProject.description}
        back={{ href: '/#projetos-parceiros', label: 'Projetos em parceria' }}>
        <div className="mf-opening-actions">
          <a className="mf-action-primary" href={selectProject.website} target="_blank" rel="noopener noreferrer">Visitar a EME Select</a>
          <a className="mf-action-quiet" href="#proposta">Conhecer o trabalho</a>
        </div>
      </ProjectHero>
      <ProjectDetails title="O trabalho em conjunto." introduction="A EME Select é uma imobiliária independente, com CNPJ próprio. O Grupo MF colaborou na criação da marca, do site e da estrutura que sustenta seu catálogo de imóveis." items={selectProject.work} />
      <section className="mf-project-next" aria-labelledby="partner-contact">
        <div className="mf-container mf-project-next-grid">
          <h2 id="partner-contact">Projetos em parceria.</h2>
          <a className="mf-action-primary" href="/parceiros#contato">Conversar sobre uma parceria</a>
        </div>
      </section>
    </EditorialPage>
  )
}
