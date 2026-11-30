import { applyGoalCommand, GOAL_DEADLINE, summarize, todayInSaoPaulo } from '../meta-w'
import type { GoalState } from '../meta-w'
import type { CentralLead, CentralProject, CentralState, DeskProfile, LeadData, ProjectDetails, StoredLead } from './types'

export class CentralConflict extends Error {}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Registro inválido.')
  return value as Record<string, unknown>
}

function textField(value: unknown, field: string, limit: number, optional = false): string {
  if (typeof value !== 'string' || (!optional && !value.trim()) || value.trim().length > limit) {
    throw new Error(`Informe ${field} com até ${limit} caracteres.`)
  }
  return value.trim()
}

function dateField(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) {
    throw new Error('Informe uma data válida.')
  }
  return value
}

function projectDetails(input: unknown): ProjectDetails {
  const obj = record(input)
  const readiness = obj.readiness
  if (readiness !== 'sell' && readiness !== 'qualify' && readiness !== 'park') throw new Error('Escolha a situação do projeto.')
  return { readiness, offer: textField(obj.offer, 'a oferta', 600), buyer: textField(obj.buyer, 'o público', 600),
    nextAction: textField(obj.nextAction, 'a próxima ação', 600) }
}

export function projectCatalog(input: unknown): CentralProject[] {
  if (!Array.isArray(input) || !input.length) throw new Error('Carteira de projetos indisponível.')
  const ids = new Set<string>()
  return input.map(value => {
    const row = record(value)
    const id = textField(row.id, 'o identificador', 80)
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || ids.has(id) || id === 'constructor') {
      throw new Error('Identificador de projeto inválido ou repetido.')
    }
    ids.add(id)
    const reference = row.reference == null ? undefined : textField(row.reference, 'a referência', 500)
    if (reference && (!/^(?:https:\/\/|\/(?!\/))/.test(reference) || reference.includes('\\'))) throw new Error('Referência inválida.')
    return { id, ...(row.kind === 'trading' ? { kind: 'trading' as const } : {}), name: textField(row.name, 'o projeto', 100), ...projectDetails(row),
      evidence: textField(row.evidence, 'a evidência', 1000), ...(reference ? { reference } : {}) }
  })
}

function leadView(goal: GoalState, lead: StoredLead): CentralLead {
  const { transferred, ...data } = lead
  if (!transferred) {
    const stage = data.stage === 'contact' && /^aguardar aprovação.+primeiro e-mail/i.test(data.nextAction) ? 'draft' : data.stage
    return { ...data, stage, goalStatus: 'none' }
  }
  const chance = goal.opportunities.find(o => o.id === lead.id)
  if (chance) return { ...data, stage: chance.stage, goalStatus: chance.stage }
  const received = goal.entries.some(entry => entry.id === lead.id)
  return { ...data, stage: 'closed', goalStatus: received ? 'received' : 'removed' }
}

export function centralState(goal: GoalState, projects: CentralProject[], today = todayInSaoPaulo()): CentralState {
  const totals = summarize(goal, today)
  return {
    projects: [...projects, ...(goal.privateProjects ?? [])].map(p => ({ ...p, ...goal.commercialProjects?.[p.id] })),
    operations: goal.operations ?? {},
    tradeDesks: goal.tradeDesks ?? {},
    tradeEntries: goal.entries.flatMap(entry => entry.deskProjectId ? [{ ...entry, deskProjectId: entry.deskProjectId }] : []),
    leads: (goal.commercialLeads ?? []).map(lead => leadView(goal, lead)),
    goal: { balanceCents: totals.balance, targetCents: goal.targetCents, gapCents: totals.gap, progress: totals.progress },
  }
}

function parseLead(value: unknown, projects: CentralProject[]): LeadData {
  const row = record(value)
  const id = row.id
  if (typeof id !== 'string' || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)) throw new Error('Identificador de contato inválido.')
  const project = projects.find(p => p.id === row.projectId)
  if (!project) throw new Error('Projeto não encontrado.')
  const stage = row.stage
  if (stage !== 'draft' && stage !== 'contact' && stage !== 'inbound' && stage !== 'proposal' && stage !== 'agreed' && stage !== 'closed') throw new Error('Etapa inválida.')
  return { id: id.toLowerCase(), projectId: project.id, stage,
    contact: textField(row.contact, 'o contato', 120), nextAction: textField(row.nextAction, 'a próxima ação', 200),
    nextContact: dateField(row.nextContact), notes: textField(row.notes ?? '', 'as notas', 500, true) }
}

function matchesFields<T extends object>(value: unknown, current: T, fields: (keyof T)[]) {
  if (!value || typeof value !== 'object') return false
  return fields.every(key => (value as T)[key] === current[key])
}

const leadFields: (keyof LeadData)[] = ['id', 'projectId', 'stage', 'contact', 'nextAction', 'nextContact', 'notes']
const projectFields: (keyof ProjectDetails)[] = ['offer', 'buyer', 'nextAction', 'readiness']

export function applyCentralCommand(goal: GoalState, catalog: CentralProject[], input: unknown, today = todayInSaoPaulo()): GoalState {
  const cmd = record(input)
  const projects = [...catalog, ...(goal.privateProjects ?? [])]
  if (cmd.action === 'startOperation' || cmd.action === 'operationStep') {
    const project = projects.find(p => p.id === cmd.projectId)
    if (!project) throw new Error('Projeto não encontrado.')
    const current = goal.operations?.[project.id]
    if (cmd.action === 'startOperation' && current) return goal
    let operation = current ?? { started: new Date().toISOString(), done: [] }
    if (cmd.action === 'operationStep') {
      const step = cmd.step
      if (!current || typeof step !== 'number' || !Number.isInteger(step) || step < 0 || step > 3 || typeof cmd.done !== 'boolean') throw new Error('Etapa inválida.')
      if (current.done.includes(step) === cmd.done) return goal
      operation = { ...current, done: cmd.done ? [...current.done, step] : current.done.filter(n => n !== step) }
    }
    return { ...goal, operations: { ...goal.operations, [project.id]: operation } }
  }
  if (cmd.action === 'addProject') {
    const row = record(cmd.project)
    if (typeof row.id !== 'string' || !/^privado-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(row.id)) throw new Error('Identificador de cadastro inválido.')
    if (row.kind != null && row.kind !== 'trading') throw new Error('Tipo de projeto inválido.')
    const [project] = projectCatalog([{ ...row, id: row.id.toLowerCase(), evidence: row.evidence || 'Cadastro do titular.' }])
    const saved = projects.find(p => p.id === project.id)
    if (saved) {
      if (matchesFields(saved, project, ['name', 'kind', 'offer', 'buyer', 'nextAction', 'evidence', 'readiness', 'reference'])) return goal
      throw new CentralConflict('Este cadastro já existe com outros dados. Atualize a carteira.')
    }
    return { ...goal, privateProjects: [...(goal.privateProjects ?? []), project] }
  }
  if (cmd.action === 'saveDesk' || cmd.action === 'tradeEntry') {
    const desk = projects.find(p => p.id === cmd.projectId && p.kind === 'trading')
    if (!desk) throw new Error('Selecione uma mesa de trade.')
    if (cmd.action === 'saveDesk') {
      const values = record(cmd.changes)
      const stage = values.stage
      if (stage !== 'research' && stage !== 'demo' && stage !== 'evaluation' && stage !== 'funded' && stage !== 'closed') throw new Error('Escolha a etapa da mesa.')
      const changes: DeskProfile = { stage, rules: textField(values.rules, 'as regras', 1500, true),
        nextReview: values.nextReview === '' ? '' : dateField(values.nextReview) }
      const current: DeskProfile = goal.tradeDesks?.[desk.id] ?? { stage: 'research', rules: '', nextReview: '' }
      const fields: (keyof DeskProfile)[] = ['stage', 'rules', 'nextReview']
      if (matchesFields(changes, current, fields)) return goal
      if (!matchesFields(cmd.previous, current, fields)) throw new CentralConflict('A ficha da mesa mudou. Confira os dados antes de salvar.')
      return { ...goal, tradeDesks: { ...goal.tradeDesks, [desk.id]: changes } }
    }
    const amount = cmd.amountCents
    if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount < 1 || amount > 1e11) throw new Error('Informe o valor efetivo em reais.')
    if (cmd.kind !== 'fee' && cmd.kind !== 'payout') throw new Error('Escolha taxa paga ou repasse recebido.')
    const date = dateField(cmd.date)
    const description = textField(cmd.description, 'a descrição', 120)
    const item = { id: cmd.id, date, label: description, cents: cmd.kind === 'fee' ? -amount : amount }
    const next = applyGoalCommand(goal, { action: 'entry', item }, today)
    if (next === goal) {
      const previous = goal.entries.find(e => e.id === String(cmd.id).toLowerCase())
      if (previous?.deskProjectId === desk.id && previous.date === date && previous.label === item.label && previous.cents === item.cents) return goal
      throw new CentralConflict('Este lançamento já foi usado ou desfeito. Confira o histórico da mesa.')
    }
    return { ...next, entries: next.entries.map(e => e.id === String(cmd.id).toLowerCase() ? { ...e, deskProjectId: desk.id } : e) }
  }
  const leads = goal.commercialLeads ?? []
  if (cmd.action === 'editProject') {
    const base = projects.find(p => p.id === cmd.id)
    if (!base) throw new Error('Projeto não encontrado.')
    const changes = projectDetails(cmd.changes)
    const current = goal.commercialProjects?.[base.id] ?? base
    if (matchesFields(changes, current, projectFields)) return goal
    if (!matchesFields(cmd.previous, current, projectFields)) throw new CentralConflict('A ficha mudou. Atualize e reabra a edição.')
    return { ...goal, commercialProjects: { ...goal.commercialProjects, [base.id]: changes } }
  }
  if (cmd.action === 'saveLead') {
    const lead = parseLead(cmd.lead, projects)
    const current = leads.find(item => item.id === lead.id)
    if (!current) {
      if (cmd.previous || goal.entries.some(e => e.id === lead.id) || goal.opportunities.some(o => o.id === lead.id) ||
        goal.retiredIds?.includes(lead.id)) throw new CentralConflict('Identificador já usado. Reabra a ficha do contato.')
      return { ...goal, commercialLeads: [...leads, lead] }
    }
    const view = leadView(goal, current)
    if (matchesFields(lead, view, leadFields)) return goal
    if (!matchesFields(cmd.previous, view, [...leadFields, 'goalStatus'])) throw new CentralConflict('O contato mudou. Atualize e reabra a ficha.')
    if (lead.projectId !== current.projectId) throw new Error('O projeto do contato é fixo.')
    if (current.transferred && lead.stage !== view.stage) throw new Error('Atualize a etapa desta oportunidade na Meta W.')
    return { ...goal, commercialLeads: leads.map(item => item.id === lead.id ? { ...item, ...lead } : item) }
  }
  if (cmd.action !== 'transfer') throw new Error('Ação desconhecida.')
  const current = leads.find(item => item.id === cmd.id)
  if (!current) throw new Error('Contato não encontrado.')
  if (current.transferred) {
    if (matchesFields(cmd, current.transferred, ['cents', 'date', 'hours'])) return goal
    throw new CentralConflict('Este contato já foi transferido com outra previsão. Confira a oportunidade na Meta W.')
  }
  const view = leadView(goal, current)
  if (!matchesFields(cmd.previous, view, [...leadFields, 'goalStatus'])) throw new CentralConflict('O contato mudou. Confira antes de enviar a previsão.')
  if (current.stage !== 'proposal' && current.stage !== 'agreed') throw new Error('Avance o contato para proposta ou combinado.')
  const date = dateField(cmd.date)
  if (date < today || date > GOAL_DEADLINE) throw new Error('A previsão de recebimento deve ficar entre hoje e 25/12.')
  const project = projects.find(p => p.id === current.projectId)
  if (!project) throw new Error('Projeto não encontrado.')
  const next = applyGoalCommand(goal, { action: 'opportunity', item: {
    id: current.id, label: `${project.name} · ${current.contact}`.slice(0, 120), stage: current.stage,
    date, cents: cmd.cents, hours: cmd.hours, nextAction: current.nextAction,
  } }, today)
  if (next === goal) throw new CentralConflict('Este identificador já consta na Meta W. Confira os registros.')
  const { cents, hours } = next.opportunities[next.opportunities.length - 1]
  return { ...next, commercialLeads: leads.map(item => item.id === current.id ? { ...item, transferred: { cents, date, hours } } : item) }
}
