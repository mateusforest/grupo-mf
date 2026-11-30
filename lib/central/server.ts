import 'server-only'

import { commercialPriority, featuredIds, orderPortfolio, priorityProjects } from './portfolio'
import { brotliDecompressSync } from 'node:zlib'
import { createSupabaseAdminClient } from '@/lib/supabase/admin'
import { canUseTeamApi, canUseCommercialCenter } from '@/lib/company/owner'
import { requireEnvValue } from '@/lib/env'
import { changePersonalGoal, GoalCommandError, readPersonalGoal } from '@/lib/meta-w-server'
import { applyCentralCommand, CentralConflict, centralState, projectCatalog } from './core'
import type { CentralProject, CentralState } from './types'

let catalog: CentralProject[] | undefined

function getPortfolio() {
  if (!catalog) {
    const compressed = Buffer.from(requireEnvValue('MF_CENTRAL_PORTFOLIO_BR'), 'base64')
    const raw = brotliDecompressSync(compressed, { maxOutputLength: 256 * 1024 }).toString('utf8')
    catalog = projectCatalog(JSON.parse(raw))
  }
  const missing = priorityProjects.filter(p => !catalog!.some(row => row.id === p.slug)).map(p => {
    const details = commercialPriority.find(row => row.id === p.slug)!
    return {id:p.slug, name:p.name, readiness:'qualify' as const, offer:details.reason, buyer:'Público a validar',
      nextAction:'Validar a demonstração e o primeiro comprador.', evidence:details.material,
      ...(p.slug === 'central-de-trading' ? {kind:'trading' as const} : {})}
  })
  return [...catalog, ...missing]
}

async function portfolioFor(id: string) {
  const base = getPortfolio()
  if (id !== process.env.MF_CENTRAL_HUB_ID) return base
  const live = await memberProjects(id)
  const names = new Map(live.map(p => [p.id, p]))
  const catalog = base.map(p => names.has(p.id) ? { ...p, name: names.get(p.id)!.name, archivedDevelopment: names.get(p.id)!.archivedDevelopment } : p)
  return [...catalog, ...live.filter(p => !base.some(b => b.id === p.id || b.name.toLowerCase() === p.name.toLowerCase()))]
}

function orderedState(state: CentralState): CentralState {
  return { ...state, projects: orderPortfolio(state.projects, p => p.id)
    .map(p => ({ ...p, archivedDevelopment: !featuredIds.includes(p.id) })) }
}

export async function readCentral(ownerId: string): Promise<CentralState | null> {
  if (!canUseCommercialCenter(ownerId)) return null
  const goal = await readPersonalGoal(ownerId)
  if (!goal) return null
  return orderedState(centralState(goal, await portfolioFor(ownerId)))
}

export async function updateCentral(ownerId: string, command: unknown): Promise<CentralState | null> {
  if (!canUseCommercialCenter(ownerId)) return null
  const projects = await portfolioFor(ownerId)
  const goal = await changePersonalGoal(ownerId, state => {
    try {
      return applyCentralCommand(state, projects, command)
    } catch (error) {
      if (error instanceof CentralConflict) throw new GoalCommandError(error.message, 409)
      throw error
    }
  })
  return goal ? orderedState(centralState(goal, projects)) : null
}

export async function memberProjects(id: string): Promise<CentralProject[]> {
  if (!canUseTeamApi(id)) return []
  const db = createSupabaseAdminClient()
  const [catalog, tasks] = await Promise.all([
    db.from('mf_products').select('slug,name,description,status').order('name'),
    db.from('mf_agent_tasks').select('prompt').eq('actor_id', id).order('created_at', { ascending: false }),
  ])
  if (catalog.error || tasks.error) throw catalog.error || tasks.error
  const projects = new Map<string, CentralProject>()
  for (const row of catalog.data) {
    projects.set(row.name, { id: row.slug, archivedDevelopment: row.status === 'development' && !featuredIds.includes(row.slug), name: row.name, offer: row.description?.slice(0, 600) || row.name,
      buyer: 'Público a confirmar', nextAction: 'Definir a próxima ação no briefing.', evidence: 'Catálogo do portal', readiness: 'qualify' })
  }
  const seen = new Set<string>()
  for (const task of tasks.data) {
    const match = /^([^|]{1,100}) \| (.+)/.exec(task.prompt)
    if (!match || seen.has(match[1])) continue
    const [, name, action] = match
    seen.add(name)
    const prev = projects.get(name)
    const slug = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    if (!slug || slug.length > 75) continue
    projects.set(name, { archivedDevelopment: prev?.archivedDevelopment, id: prev?.id ?? 'task-' + slug, name, offer: prev?.offer ?? name,
      buyer: prev?.buyer ?? 'Público a confirmar', nextAction: action.slice(0, 600), readiness: 'qualify',
      evidence: 'Tarefa da conta', ...(name === 'Mesa de trade' ? { kind: 'trading' as const } : {}) })
  }
  const emerging = [
    { name: 'Spatial AI', offer: 'Proposta de piloto exploratório para validar um caso de uso de IA espacial.', buyer: 'Hipótese: equipes que já trabalham com visualização espacial.', nextAction: 'Identificar a pasta e o responsável; gravar uma demonstração de uma tarefa e entrevistar um possível comprador.' },
    { name: 'Ventra Mini', offer: 'Estudo visual do conceito Mini para discussão de aplicação.', buyer: 'Hipótese: estúdios de design e escritórios de arquitetura.', nextAction: 'Apresentar a simulação de fluxo a um escritório de arquitetura e validar os requisitos de um estudo de viabilidade.' },
  ]
  for (const details of emerging) {
    const project = projects.get(details.name)
    if (project) projects.set(details.name, { ...project, ...details })
  }
  return [...projects.values()].sort((a, b) => Number(seen.has(b.name)) - Number(seen.has(a.name)) || a.name.localeCompare(b.name))
}
