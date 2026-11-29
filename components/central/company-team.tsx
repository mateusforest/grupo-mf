'use client'

import { useState } from 'react'
import type { CentralProject } from '@/lib/central/types'
import { TeamPanel } from './team-panel'
import { ProviderPanel } from './provider-panel'
import styles from './central.module.css'

export function CompanyTeam({ projects }: { projects: CentralProject[] }) {
  const [id, setId] = useState(projects[0]?.id)
  const project = projects.find(p => p.id === id)
  if (!project) return <p>Nenhum projeto disponível nesta conta.</p>
  return <section className={styles.central}><div className={styles.stack}>
    <h1>Equipe por API</h1>
    <label className={styles.selectLabel}>Projeto
      <select value={id} onChange={e => setId(e.target.value)}>
        {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
    </label>
    <TeamPanel key={id} project={project} />
    <ProviderPanel key={'vault-' + id} project={project} />
  </div></section>
}
