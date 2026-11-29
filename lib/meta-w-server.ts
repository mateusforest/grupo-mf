import 'server-only'

import { canUseCommercialCenter } from '@/lib/company/owner'
import { requireEnvValue } from '@/lib/env'
import { applyGoalCommand, withDownPaymentOptions, type GoalState } from '@/lib/meta-w'
import { decodeGoalSnapshot, encodeGoalSnapshot } from '@/lib/meta-w-storage'
import { createSupabaseAdminClient } from '@/lib/supabase/admin'

export class GoalCommandError extends Error {
  readonly status: 400 | 409

  constructor(message: string, status: 400 | 409) {
    super(message)
    this.status = status
  }
}

function getStorage() {
  return createSupabaseAdminClient().storage.from('mf-personal-goals')
}

async function readGoalRecord(storage: ReturnType<typeof getStorage>, ownerId: string, key: string) {
  const { data, error } = await storage.list(ownerId, { limit: 1, sortBy: { column: 'name', order: 'desc' } })
  if (error) throw error
  const name = data[0]?.name
  if (!name) {
    if (ownerId !== process.env.MF_CENTRAL_HUB_ID) return null
    const state = withDownPaymentOptions({ openingCents: 1500000, targetCents: 65000000,
      vehiclePriceCents: 98500000, entries: [], opportunities: [] }, [65000000, 70000000])
    return { revision: 0, state }
  }
  if (!/^\d{12}\.json$/.test(name)) throw new Error('Revisão da meta inválida.')

  const download = await storage.download(`${ownerId}/${name}`)
  if (download.error) throw download.error
  const snapshot = decodeGoalSnapshot(ownerId, await download.data.text(), key)
  const options = JSON.parse(requireEnvValue('MF_GOAL_DOWN_PAYMENTS_CENTS'))
  return { revision: Number(name.slice(0, 12)), state: withDownPaymentOptions(snapshot, options) }
}

export async function readPersonalGoal(ownerId: string): Promise<GoalState | null> {
  if (!canUseCommercialCenter(ownerId)) return null
  const record = await readGoalRecord(getStorage(), ownerId, requireEnvValue('MF_GOAL_STORAGE_KEY'))
  return record?.state ?? null
}

export async function updatePersonalGoal(ownerId: string, command: unknown): Promise<GoalState | null> {
  return changePersonalGoal(ownerId, state => applyGoalCommand(state, command))
}

// Both dashboards commit to the same revision, so a transfer and its source lead stay in sync.
export async function changePersonalGoal(ownerId: string, change: (state: GoalState) => GoalState): Promise<GoalState | null> {
  if (!canUseCommercialCenter(ownerId)) return null
  const storage = getStorage()
  const key = requireEnvValue('MF_GOAL_STORAGE_KEY')
  for (let attempt = 0; attempt < 5; attempt++) {
    const record = await readGoalRecord(storage, ownerId, key)
    if (!record) return null

    let next: GoalState
    try {
      next = change(record.state)
    } catch (error) {
      if (error instanceof GoalCommandError) throw error
      if (error instanceof Error) throw new GoalCommandError(error.message, 400)
      throw error
    }
    if (next === record.state) return record.state

    const revision = String(record.revision + 1).padStart(12, '0')
    if (revision.length > 12) throw new Error('Limite de revisões excedido.')
    const path = `${ownerId}/${revision}.json`
    const encrypted = encodeGoalSnapshot(ownerId, next, key)
    const { error } = await storage.upload(path, Buffer.from(encrypted, 'utf8'), {
      upsert: false, cacheControl: '0', contentType: 'application/json',
    })
    if (!error) return next
    const conflict = error.status === 409 || ['409', 'Duplicate', 'ResourceAlreadyExists'].includes(error.statusCode ?? '') ||
      /duplicate|resource already exists/i.test(error.message)
    if (!conflict) throw error
  }
  throw new GoalCommandError('A meta recebeu outras alterações. Atualize e tente novamente.', 409)
}

export function financialView(state: GoalState): GoalState {
  const { commercialLeads, commercialProjects, ...financial } = state
  return financial
}
