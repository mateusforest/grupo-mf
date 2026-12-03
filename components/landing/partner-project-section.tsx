import Image from 'next/image'
import { selectProject, selectProjectHref } from '@/lib/public-products'

export function PartnerProjectSection() {
  return (
    <section id="projetos-parceiros" className="mf-case" aria-labelledby="partner-project-title">
      <div className="mf-container mf-case-layout">
        <div className="mf-case-plate">
          <Image src={selectProject.logo} alt="Marca da EME Select" width={420} height={420} sizes="(max-width: 760px) 62vw, 280px" />
        </div>
        <div className="mf-case-copy">
          <p className="mf-kicker"><i aria-hidden="true" /> Projeto em parceria</p>
          <h2 id="partner-project-title">EME Select.</h2>
          <p>Da identidade visual ao catálogo de imóveis, o Grupo MF desenvolveu a presença digital da EME Select, imobiliária independente que atua com CNPJ próprio.</p>
          <a className="mf-action-line" href={selectProjectHref}>Conhecer a parceria</a>
        </div>
      </div>
    </section>
  )
}
