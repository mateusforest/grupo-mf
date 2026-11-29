import type { CentralProject, DeskProfile, ProjectDetails, StoredLead } from './central/types'

export const GOAL_START = '2026-11-29'
export const GOAL_DEADLINE = '2026-12-25'

export type GoalEntry = { id: string; label: string; cents: number; date: string; deskProjectId?: string }
export type Opportunity = GoalEntry & {
  stage: 'proposal' | 'agreed'
  hours: number
  nextAction: string
}
export type GoalState = {
  openingCents: number
  targetCents: number
  vehiclePriceCents?: number
  downPaymentOptionsCents?: number[]
  entries: GoalEntry[]
  opportunities: Opportunity[]
  retiredIds?: string[]
  commercialLeads?: StoredLead[]
  commercialProjects?: Record<string, ProjectDetails>
  privateProjects?: CentralProject[]
  operations?: Record<string, import('./central/types').Operation>
  tradeDesks?: Record<string, DeskProfile>
}

export function withDownPaymentOptions(state: GoalState, options: number[]): GoalState {
  // Os registros anteriores à escolha da entrada guardavam o preço integral em targetCents.
  const vehiclePriceCents = state.vehiclePriceCents ?? state.targetCents
  if (!Number.isSafeInteger(vehiclePriceCents) || vehiclePriceCents <= 0) {
    throw new Error('O preço do veículo precisa ser um valor positivo em centavos.')
  }
  if (!Array.isArray(options) || !options.length || new Set(options).size !== options.length) {
    throw new Error('Configure opções de entrada distintas para a meta.')
  }
  for (const cents of options) {
    if (!Number.isSafeInteger(cents) || cents <= 0 || cents >= vehiclePriceCents) {
      throw new Error('Cada entrada precisa ser um valor positivo em centavos, inferior ao preço do veículo.')
    }
  }
  const targetCents = options.includes(state.targetCents) ? state.targetCents : options[0]
  const current = state.downPaymentOptionsCents
  if (state.vehiclePriceCents === vehiclePriceCents && state.targetCents === targetCents &&
    current?.length === options.length && options.every((cents, index) => current[index] === cents)) {
    return state
  }
  return { ...state, targetCents, vehiclePriceCents, downPaymentOptionsCents: [...options] }
}

const saoPaulo = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
})

export function todayInSaoPaulo(now = new Date()) {
  return saoPaulo.format(now)
}

export function summarize(state: GoalState, today = todayInSaoPaulo()) {
  const cutoff = today < GOAL_DEADLINE ? today : GOAL_DEADLINE
  const balance = state.entries.reduce((sum, item) => sum + (item.date <= cutoff ? item.cents : 0), state.openingCents)
  const gap = Math.max(0, state.targetCents - balance)
  const days = Math.max(0, 1 + (Date.parse(GOAL_DEADLINE) - Date.parse(today < GOAL_START ? GOAL_START : today)) / 86400000)
  const eligible = state.opportunities.filter(item => item.date >= today && item.date <= GOAL_DEADLINE)
  const agreed = eligible.reduce((sum, item) => sum + (item.stage === 'agreed' ? item.cents : 0), balance)
  const possible = eligible.reduce((sum, item) => sum + item.cents, balance)
  return {
    balance, gap, days, agreed, possible,
    financingCents: (state.vehiclePriceCents ?? state.targetCents) - state.targetCents,
    daily: days ? Math.round(gap / days) : 0,
    progress: Math.min(100, Math.max(0, balance / state.targetCents * 100)),
  }
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Registro inválido.')
  return value as Record<string, unknown>
}

function identifier(value: unknown) {
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
    throw new Error('Identificador inválido.')
  }
  return value.toLowerCase()
}

function fieldText(value: unknown, max: number, label: string) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw new Error(`Preencha ${label} com até ${max} caracteres.`)
  }
  return value.trim()
}

function parseEntry(source: unknown): GoalEntry {
  const item = record(source)
  const { date, cents } = item
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date || date < GOAL_START) {
    throw new Error('Informe uma data válida a partir do início da meta.')
  }
  if (typeof cents !== 'number' || !Number.isSafeInteger(cents) || cents === 0 || Math.abs(cents) > 1e11) {
    throw new Error('Informe um valor válido, diferente de zero.')
  }
  return { id: identifier(item.id), label: fieldText(item.label, 120, 'a descrição'), cents, date }
}

function parseOpportunity(source: unknown): Opportunity {
  const item = record(source)
  const entry = parseEntry(item)
  const { stage, hours } = item
  if (stage !== 'proposal' && stage !== 'agreed') throw new Error('Escolha a etapa da oportunidade.')
  if (entry.cents <= 0) throw new Error('O valor líquido previsto precisa ser positivo.')
  if (typeof hours !== 'number' || !Number.isFinite(hours) || hours <= 0 || hours > 1000 ||
    Math.abs(hours * 100 - Math.round(hours * 100)) > 1e-8) {
    throw new Error('Informe de 0,01 até 1.000 horas de trabalho restante.')
  }
  return { ...entry, stage, hours, nextAction: fieldText(item.nextAction, 200, 'o próximo passo') }
}

function sameOpportunity(a: Opportunity, b: Opportunity) {
  return a.id === b.id && a.label === b.label && a.cents === b.cents && a.date === b.date &&
    a.stage === b.stage && a.hours === b.hours && a.nextAction === b.nextAction
}

export function applyGoalCommand(state: GoalState, input: unknown, today = todayInSaoPaulo()): GoalState {
  const cmd = record(input)
  if (cmd.action === 'setDownPayment') {
    const cents = cmd.cents
    if (typeof cents !== 'number' || !Number.isSafeInteger(cents) || !state.downPaymentOptionsCents?.includes(cents)) {
      throw new Error('Escolha uma das entradas disponíveis.')
    }
    if (cents === state.targetCents) return state
    if (cmd.previousCents !== undefined && cmd.previousCents !== state.targetCents) {
      throw new Error('A entrada mudou. Atualize para escolher novamente.')
    }
    return { ...state, targetCents: cents }
  }
  if (cmd.action === 'entry' || cmd.action === 'opportunity') {
    const item = cmd.action === 'entry' ? parseEntry(cmd.item) : parseOpportunity(cmd.item)
    // Stable IDs survive retries, including a delayed retry after a reversal or receipt.
    if (state.entries.some(e => e.id === item.id) || state.opportunities.some(o => o.id === item.id) ||
      state.retiredIds?.includes(item.id)) return state
    if (cmd.action === 'opportunity') return { ...state, opportunities: [...state.opportunities, item as Opportunity] }
    if (item.date > today || item.date > GOAL_DEADLINE) throw new Error('Use a data efetiva do lançamento, até hoje e até 25/12.')
    return { ...state, entries: [...state.entries, item] }
  }
  if (cmd.action === 'updateOpportunity') {
    const replacement = parseOpportunity(cmd.item)
    const previous = parseOpportunity(cmd.previous)
    const current = state.opportunities.find(o => o.id === replacement.id)
    if (!current) throw new Error('Esta oportunidade já foi recebida ou excluída.')
    if (sameOpportunity(current, replacement)) return state
    if (!sameOpportunity(current, previous)) throw new Error('A oportunidade mudou. Reabra a edição para usar os valores atuais.')
    return { ...state, opportunities: state.opportunities.map(o => o.id === current.id ? replacement : o) }
  }
  const id = identifier(cmd.id)
  if (cmd.action === 'removeEntry' || cmd.action === 'removeOpportunity') {
    const field = cmd.action === 'removeEntry' ? 'entries' : 'opportunities'
    if (!state[field].some(item => item.id === id)) return state
    return { ...state, [field]: state[field].filter(item => item.id !== id), retiredIds: [...(state.retiredIds ?? []), id] }
  }
  if (cmd.action === 'receive') {
    if (state.entries.some(item => item.id === id) || state.retiredIds?.includes(id)) return state
    const opportunity = state.opportunities.find(item => item.id === id)
    if (!opportunity) throw new Error('Oportunidade não encontrada.')
    if (cmd.previous && !sameOpportunity(opportunity, parseOpportunity(cmd.previous))) {
      throw new Error('A oportunidade mudou. Confira o valor antes de confirmar o recebimento.')
    }
    if (today < GOAL_START || today > GOAL_DEADLINE) throw new Error('A data do recebimento está fora do prazo desta meta.')
    const entry = { id, label: opportunity.label, date: today, cents: opportunity.cents }
    return { ...state, entries: [...state.entries, entry], opportunities: state.opportunities.filter(o => o.id !== id) }
  }
  throw new Error('Ação desconhecida.')
}
