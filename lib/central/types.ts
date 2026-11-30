export type CentralProject = {
  id: string
  archivedDevelopment?: boolean
  kind?: 'trading'
  name: string
  readiness: 'sell' | 'qualify' | 'park'
  offer: string
  buyer: string
  nextAction: string
  evidence: string
  reference?: string
}

export type LeadData = {
  id: string
  projectId: string
  contact: string
  nextAction: string
  nextContact: string
  stage: 'draft' | 'contact' | 'inbound' | 'proposal' | 'agreed' | 'closed'
  notes: string
}

export type StoredLead = LeadData & { transferred?: { cents: number; date: string; hours: number } }
export type ProjectDetails = Pick<CentralProject, 'offer' | 'buyer' | 'nextAction' | 'readiness'>
export type DeskProfile = {
  stage: 'research' | 'demo' | 'evaluation' | 'funded' | 'closed'
  rules: string
  nextReview: string
}
export type DeskEntry = { id: string; deskProjectId: string; label: string; date: string; cents: number }
export type CentralLead = LeadData & { goalStatus: 'none' | 'proposal' | 'agreed' | 'received' | 'removed' }
export type Operation = { started: string; done: number[] }
export type CentralState = {
  operations: Record<string, Operation>
  projects: CentralProject[]
  tradeDesks: Record<string, DeskProfile>
  tradeEntries: DeskEntry[]
  leads: CentralLead[]
  goal: { balanceCents: number; targetCents: number; gapCents: number; progress: number }
}
