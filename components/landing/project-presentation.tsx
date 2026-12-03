import type { ReactNode } from 'react'
import Image from 'next/image'
import { ArrowLeft } from 'lucide-react'
import type { ProductCapability } from '@/lib/public-products'
import './project-pages.css'

type ProjectHeroProps = {
  id: string
  name: string
  category: string
  headline: string
  logo: string
  back: { href: string; label: string }
  status?: string
  children: ReactNode
}

export function ProjectHero({ id, name, category, headline, logo, back, status, children }: ProjectHeroProps) {
  const spatial = id === 'eme-spatial'
  return (
    <section className="mf-project-opening" aria-labelledby="project-title">
      <div className="mf-container">
        <a className="mf-project-back" href={back.href}><ArrowLeft size={16} aria-hidden="true" />{back.label}</a>
        <div className="mf-project-stage">
          <div className="mf-project-copy">
            <p className="mf-kicker"><i aria-hidden="true" />{category}</p>
            <h1 id="project-title">{name}.</h1>
            <p className="mf-project-headline">{headline}</p>
            {status && <p className="mf-project-phase">{status}</p>}
            {children}
          </div>
          <div className="mf-project-plate" data-project={id} aria-hidden="true">
            <Image className={spatial ? 'mf-project-photo' : 'mf-project-symbol'}
              src={spatial ? '/editorial/spatial-interior.webp' : logo} alt=""
              width={spatial ? 1000 : 640} height={spatial ? 630 : 640}
              sizes="(max-width: 760px) 90vw, 47vw" priority />
            {spatial && <Image className="mf-project-seal" src={logo} alt="" width={48} height={48} />}
          </div>
        </div>
      </div>
    </section>
  )
}

type ProjectDetailsProps = {
  title: string
  introduction: string
  audience?: string
  items: ProductCapability[]
}

export function ProjectDetails({ title, introduction, audience, items }: ProjectDetailsProps) {
  return (
    <section id="proposta" className="mf-project-details" aria-labelledby="project-details-title">
      <div className="mf-container">
        <div className="mf-project-intro">
          <h2 id="project-details-title">{title}</h2>
          <div>
            <p>{introduction}</p>
            {audience && <p className="mf-project-audience"><strong>Para quem</strong>{audience}</p>}
          </div>
        </div>
        <div className="mf-project-capabilities">
          {items.map(item => <article key={item.title}><h3>{item.title}</h3><p>{item.description}</p></article>)}
        </div>
      </div>
    </section>
  )
}
