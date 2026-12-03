import Image from 'next/image'
import { ChevronRight } from 'lucide-react'
import { developmentProducts, productHref } from '@/lib/public-products'

const studies: Record<string, { phase: string; summary: string }> = {
  cos: { phase: 'Em desenvolvimento', summary: 'Um sistema conversacional para organizar o trabalho das equipes.' },
  'escudo-mf': { phase: 'Versão inicial disponível', summary: 'Um diagnóstico de segurança do Windows 11, explicado em português.' },
  ventra: { phase: 'Conceito em estudo', summary: 'Uma coluna eólica residencial que explora a relação entre vento e design.' },
}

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
                <small>{studies[product.id]?.phase ?? 'Em desenvolvimento'}</small>
                <h3>{product.name}</h3>
                <p>{studies[product.id]?.summary ?? product.description}</p>
              </div>
              <ChevronRight size={21} aria-hidden="true" />
            </a>
          ))}
        </div>
      </div>
    </section>
  )
}
