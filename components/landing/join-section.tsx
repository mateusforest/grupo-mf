import { ChevronRight } from 'lucide-react'

const opportunities = [
  { title: 'Investidores', description: 'Converse sobre os negócios do grupo.', href: '/investidores' },
  { title: 'Carreiras', description: 'Apresente seu trabalho à equipe.', href: '/carreiras' },
  { title: 'Parceiros', description: 'Proponha uma colaboração.', href: '/parceiros' },
]

export function JoinSection() {
  return (
    <section id="investidores" className="mf-invitation" aria-labelledby="join-title">
      <div className="mf-container mf-invitation-layout">
        <div id="submeta-projeto">
          <p className="mf-kicker"><i aria-hidden="true" /> Contato</p>
          <h2 id="join-title">O que podemos<br />criar juntos?</h2>
          <p>Traga sua ideia para o MF Labs. Conte o que quer resolver e para quem.</p>
          <a className="mf-action-primary" href="/mf-labs#apresentar">Apresentar meu projeto</a>
        </div>
        <div className="mf-contact-list">
          {opportunities.map(item => <a key={item.href} href={item.href}><div><h3>{item.title}</h3><p>{item.description}</p></div><ChevronRight size={23} aria-hidden="true" /></a>)}
        </div>
      </div>
    </section>
  )
}
