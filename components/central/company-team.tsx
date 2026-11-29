'use client'

import { useState } from 'react'
import type { CentralProject } from '@/lib/central/types'
import { TeamPanel } from './team-panel'
import { ProviderPanel } from './provider-panel'
import styles from './central.module.css'
import { commercialPriority } from '@/lib/central/portfolio'

export function CompanyTeam({ projects, initialProject }: { projects: CentralProject[]; initialProject?: string }) {
  const ordered = [...commercialPriority.flatMap(item => projects.filter(p => p.id === item.id)),
    ...projects.filter(p => !commercialPriority.some(item => item.id === p.id))]
  const active = ordered.filter(p => !p.archivedDevelopment)
  const archived = ordered.filter(p => p.archivedDevelopment)
  const [id, setId] = useState(projects.find(p => p.id === initialProject)?.id ?? active[0]?.id ?? archived[0]?.id)
  const project = projects.find(p => p.id === id)
  if (!project) return <p>Nenhum projeto disponível nesta conta.</p>
  return <section className={styles.central}><div className={styles.stack}>
    <h1>Equipe por API</h1>
    <label className={styles.selectLabel}>Projeto
      <select value={id} onChange={e => setId(e.target.value)}>
        {active.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        {archived.length > 0 && <optgroup label="Arquivo · Desenvolvimento">{archived.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>}
      </select>
    </label>
    <TeamPanel key={id} project={project} />
    <ProviderPanel key={'vault-' + id} project={project} />
  </div></section>
}
