import Image from 'next/image'
import { LinkedinIcon } from './brand-icons'

export function FounderSection() {
  return (
    <section id="sobre" className="mf-founder-profile" aria-labelledby="about-title">
      <div className="mf-container mf-founder-layout">
        <div className="mf-founder-copy">
          <p className="mf-kicker"><i aria-hidden="true" /> O grupo</p>
          <h2 id="about-title">Quem está<br />por trás.</h2>
          <p>Mateus Forest fundou o Grupo MF depois de trabalhar com importação, exportação e gestão de equipes. Hoje, aproxima essa experiência da criação de produtos e do uso de inteligência artificial nos negócios.</p>
          <div className="mf-byline"><div><strong>Mateus Forest</strong><span>Fundador do Grupo MF</span></div>
            <a href="https://www.linkedin.com/in/mateus-forest-4664b816a/" aria-label="Mateus Forest no LinkedIn"><LinkedinIcon width={20} height={20} /></a>
          </div>
        </div>
        <div className="mf-founder-photo"><Image src="/mateus-forest.webp" alt="Mateus Forest, fundador do Grupo MF" width={1536} height={1024} sizes="(max-width: 760px) 90vw, 43vw" /></div>
      </div>
    </section>
  )
}
