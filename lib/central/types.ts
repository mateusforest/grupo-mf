export type CentralProject = {
  id: string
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
  stage: 'contact' | 'proposal' | 'agreed' | 'closed'
  notes: string
}

export type StoredLead = LeadData & { transferred?: { cents: number; date: string; hours: number } }
export type ProjectDetails = Pick<CentralProject, 'offer' | 'buyer' | 'nextAction' | 'readiness'>
export type CentralLead = LeadData & { goalStatus: 'none' | 'proposal' | 'agreed' | 'received' | 'removed' }
export type CentralState = {
  projects: CentralProject[]
  leads: CentralLead[]
  goal: { balanceCents: number; targetCents: number; gapCents: number; progress: number }
}
