import type { CentralProject, DeskProfile } from './types'

export const TEAM_PROVIDERS = ['anthropic', 'openai'] as const
export type TeamProvider = typeof TEAM_PROVIDERS[number] | 'xai'
export type TeamStatus = 'pending' | 'running' | 'failed' | 'interrupted' | 'completed'
export type TeamProject = Pick<CentralProject, 'id' | 'name' | 'offer' | 'buyer' | 'nextAction' | 'kind'> & { desk?: DeskProfile }

export type TeamStep = {
  index: number
  provider: TeamProvider
  status: TeamStatus
  attempts: number
  startedAt?: string
  finishedAt?: string
  leaseUntil?: string
  model?: string
  text?: string
  error?: string
}

export type TeamRun = {
  coordinator?: 'dot'
  approval?: { at: string }
  protocol?: 'api' | 'legacy'
  id: string
  projectId: string
  project: TeamProject
  goal: string
  createdAt: string
  updatedAt: string
  status: TeamStatus
  steps: TeamStep[]
}

export type TeamStepResult =
  | { ok: true; model: string; text: string }
  | { ok: false; error: string; model?: string }

export type TeamClaim = { run: TeamRun; token: string | null; step: number | null }
