import 'server-only'

import { brotliDecompressSync } from 'node:zlib'
import { isCompanyOwnerId } from '@/lib/company/owner'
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
  return catalog
}

export async function readCentral(ownerId: string): Promise<CentralState | null> {
  if (!isCompanyOwnerId(ownerId)) return null
  const goal = await readPersonalGoal(ownerId)
  return goal ? centralState(goal, getPortfolio()) : null
}

export async function updateCentral(ownerId: string, command: unknown): Promise<CentralState | null> {
  if (!isCompanyOwnerId(ownerId)) return null
  const projects = getPortfolio()
  const goal = await changePersonalGoal(ownerId, state => {
    try {
      return applyCentralCommand(state, projects, command)
    } catch (error) {
      if (error instanceof CentralConflict) throw new GoalCommandError(error.message, 409)
      throw error
    }
  })
  return goal ? centralState(goal, projects) : null
}
