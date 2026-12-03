import Image from 'next/image'
import { portfolioProducts, productHref } from '@/lib/public-products'
import { HeroArtwork } from './hero-artwork'

const highlights = ['travelpro', 'atenda', 'eme-spatial', 'helpu-local', 'pingou']

export function HeroSection() {
  return (
    <section className="mf-opening" aria-labelledby="hero-title">
      <div className="mf-container">
        <div className="mf-opening-stage">
          <div className="mf-opening-copy">
            <p className="mf-kicker"><i aria-hidden="true" /> Tecnologia e inovação</p>
            <h1 id="hero-title">Tecnologia que<br />abre caminhos.</h1>
            <p className="mf-opening-intro">Criamos software, experiências em 3D e agentes de IA para quem trabalha com turismo, imóveis e comércio.</p>
            <div className="mf-opening-actions">
              <a className="mf-action-primary" href="#produtos">Explorar projetos</a>
              <a className="mf-action-quiet" href="/mf-labs">Conhecer o MF Labs</a>
            </div>
          </div>
          <HeroArtwork />
        </div>
        <nav className="mf-brand-strip" aria-label="Projetos em destaque">
          <span>Do nosso <br />ecossistema</span>
          <div>{highlights.map(id => {
            const item = portfolioProducts.find(product => product.id === id)
            return item && <a key={id} href={productHref(id)}><Image alt="" src={item.logo} width={30} height={30} />{item.name}</a>
          })}</div>
        </nav>
      </div>
    </section>
  )
}
