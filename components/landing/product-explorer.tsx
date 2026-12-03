'use client'

import Image from 'next/image'
import { Box, Compass, Gift, Handshake, Sprout, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { areas, directory, type Area, type DirectoryProject } from './project-directory'

const featureIds = ['atenda', 'eme-spatial']
const projectIcons = { faro: Compass, trato: Handshake, pomar: Sprout, zupresa: Gift }

function ProjectCover({ project }: { project: DirectoryProject }) {
  const spatial = project.id === 'eme-spatial'
  return (
    <a className={'mf-cover ' + (spatial ? 'mf-cover-spatial' : 'mf-cover-atenda')} href={project.href}>
      <Image className="mf-cover-image" src={spatial ? '/editorial/spatial-interior.webp' : '/editorial/atenda-dot.webp'} alt="" width={800} height={640} sizes="(max-width: 760px) 90vw, 48vw" />
      <span className="mf-cover-category">{spatial ? 'Arquitetura imersiva' : 'Inteligência artificial'}</span>
      <div className="mf-cover-caption">
        <h3>{project.name}</h3>
        <p>{project.summary}</p>
      </div>
      <span className="mf-cover-open" aria-hidden="true"><ChevronRight size={20} /></span>
    </a>
  )
}

function ProjectRow({ project }: { project: DirectoryProject }) {
  const Icon = projectIcons[project.id as keyof typeof projectIcons] ?? Box
  return (
    <a className="mf-directory-row" href={project.href}>
      <span className="mf-project-mark" data-project={project.id}>
        {project.logo ? <Image src={project.logo} width={44} height={44} alt="" /> : <Icon size={23} aria-hidden="true" />}
      </span>
      <div><h3>{project.name}</h3><p>{project.summary}</p>
        {project.status && <small>{project.status}</small>}
      </div>
      <ChevronRight className="mf-row-chevron" size={19} aria-hidden="true" />
    </a>
  )
}

export function ProductExplorer() {
  const [area, setArea] = useState<Area>('Todos')
  const filtered = directory.filter(item => area === 'Todos' || area === item.area)
  const featured = featureIds.flatMap(id => filtered.filter(item => item.id === id))
  const other = filtered.filter(item => !featureIds.includes(item.id))
  return (
    <div>
      <div className="mf-filters">
        <div role="group" aria-label="Filtrar projetos por área">
          {areas.map(item => <button type="button" aria-pressed={area === item} onClick={() => setArea(item)} key={item}>{item}</button>)}
        </div>
        <p role="status">{filtered.length} {filtered.length === 1 ? 'projeto' : 'projetos'}</p>
      </div>
      {featured.length > 0 && <div className="mf-covers">{featured.map(item => <ProjectCover key={item.id} project={item} />)}</div>}
      {other.length > 0 && <div className="mf-directory" key={area}>{other.map(item => <ProjectRow key={item.id} project={item} />)}</div>}
    </div>
  )
}
