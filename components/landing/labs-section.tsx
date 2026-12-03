import Image from 'next/image'
import { ChevronRight } from 'lucide-react'
import { developmentProducts, productHref } from '@/lib/public-products'

export function LabsSection() {
  return (
    <section id="mf-labs" className="mf-lab-feature" aria-labelledby="labs-title">
      <div className="mf-container mf-lab-layout">
        <div className="mf-lab-story">
          <p className="mf-kicker"><i aria-hidden="true" /> Pesquisa e desenvolvimento</p>
          <h2 id="labs-title">Dentro do<br />MF Labs.</h2>
          <p>É aqui que investigamos uma pergunta, testamos uma hipótese e decidimos o que vale construir. Conheça os projetos em diferentes etapas do laboratório.</p>
          <a className="mf-action-primary" href="/mf-labs">Conhecer o laboratório</a>
        </div>
        <div className="mf-lab-list">
          {developmentProducts.map(product => (
            <a href={productHref(product.id)} key={product.id}>
              <Image src={product.logo} alt="" width={50} height={50} />
              <div>
                <small>{product.status}</small>
                <h3>{product.name}</h3>
                <p>{product.labSummary ?? product.description}</p>
              </div>
              <ChevronRight size={21} aria-hidden="true" />
            </a>
          ))}
        </div>
      </div>
    </section>
  )
}
