import 'server-only'

import { createCipheriv, createDecipheriv, hkdfSync, randomBytes, randomUUID } from 'node:crypto'
import { canUseTeamApi } from '@/lib/company/owner'
import { requireEnvValue } from '@/lib/env'
import { createSupabaseAdminClient } from '@/lib/supabase/admin'
import { TEAM_PROVIDERS, type TeamClaim, type TeamProject, type TeamRun, type TeamStep, type TeamStepResult } from './team-types'

const LEASE_MS = 4 * 60_000
const MAX_OUTPUT = 15_000
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const FILE_REVISION = /^\d{12}\.json$/

type StoredStep = TeamStep & { token?: string }
type StoredRun = Omit<TeamRun, 'status' | 'steps'> & { steps: StoredStep[] }
type RecordVersion = { revision: number; run: StoredRun }
type Context = ReturnType<typeof context>
type Store = ReturnType<ReturnType<typeof createSupabaseAdminClient>['storage']['from']>

export class TeamStoreError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}

function validateOwnerProject(ownerId: string, projectId: string) {
  if (!canUseTeamApi(ownerId)) throw new TeamStoreError(404, 'Equipe indisponível.')
  if (typeof projectId !== 'string' || projectId.length > 80 || !SLUG.test(projectId)) {
    throw new TeamStoreError(400, 'Projeto inválido.')
  }
  return `team-runs/v1/${ownerId}/${projectId}`
}

function context(ownerId: string, projectId: string, runId: string) {
  const folder = validateOwnerProject(ownerId, projectId)
  if (typeof runId !== 'string' || !UUID.test(runId)) throw new TeamStoreError(400, 'Sessão inválida.')
  const id = runId.toLowerCase()
  const secret = requireEnvValue('MF_GOAL_STORAGE_KEY')
  if (!/^[a-f0-9]{64}$/i.test(secret)) throw new Error('Chave da equipe indisponível.')
  const key = Buffer.from(hkdfSync('sha256', Buffer.from(secret, 'hex'), 'mf-commercial-team/v1',
    Buffer.from(`${ownerId}/${projectId}/${id}`), 32))
  return { id, key, manifest: `${folder}/created/${id}.json`, revisions: `${folder}/runs/${id}` }
}

function getStore() { return createSupabaseAdminClient().storage.from('mf-personal-goals') }

function encode(ctx: Context, path: string, run: StoredRun) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', ctx.key, iv)
  cipher.setAAD(Buffer.from(path))
  const data = Buffer.concat([cipher.update(JSON.stringify(run), 'utf8'), cipher.final()])
  return Buffer.from(JSON.stringify({ v: 1, data: Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64') }))
}

function decode(ctx: Context, path: string, body: string): StoredRun {
  if (body.length > 800_000) throw new Error('Registro da equipe excede o limite.')
  const envelope = JSON.parse(body)
  if (envelope?.v !== 1 || typeof envelope.data !== 'string') throw new Error('Registro da equipe inválido.')
  const bytes = Buffer.from(envelope.data, 'base64')
  if (bytes.length < 29) throw new Error('Registro da equipe incompleto.')
  const decipher = createDecipheriv('aes-256-gcm', ctx.key, bytes.subarray(0, 12))
  decipher.setAAD(Buffer.from(path))
  decipher.setAuthTag(bytes.subarray(12, 28))
  return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8'))
}

function storageConflict(error: { status?: number; statusCode?: string; message: string }) {
  return error.status === 409 || ['409', 'Duplicate', 'ResourceAlreadyExists'].includes(error.statusCode ?? '') ||
    /duplicate|resource already exists/i.test(error.message)
}

async function writeOnce(store: Store, ctx: Context, path: string, run: StoredRun) {
  const { error } = await store.upload(path, encode(ctx, path, run), {
    upsert: false, contentType: 'application/json', cacheControl: '0',
  })
  if (!error) return true
  if (storageConflict(error)) return false
  throw error
}

async function readLatest(store: Store, ctx: Context): Promise<RecordVersion | null> {
  const { data, error } = await store.list(ctx.revisions, { limit: 1, sortBy: { column: 'name', order: 'desc' } })
  if (error) throw error
  const name = data[0]?.name
  if (name && !FILE_REVISION.test(name)) throw new Error('Revisão da equipe inválida.')
  const path = name ? `${ctx.revisions}/${name}` : ctx.manifest
  const file = await store.download(path, undefined, { cache: 'no-store' })
  if (file.error) {
    if (!name && (file.error.status === 404 || file.error.statusCode === '404' || /not[ _-]?found|does not exist/i.test(file.error.message))) return null
    throw file.error
  }
  return { revision: name ? Number(name.slice(0, 12)) : 0, run: decode(ctx, path, await file.data.text()) }
}

function visible(run: StoredRun, now = Date.now()): TeamRun {
  const steps = run.steps.map(({ token: _token, ...step }): TeamStep => {
    if (step.status === 'running' && step.leaseUntil && Date.parse(step.leaseUntil) <= now) {
      return { ...step, status: 'interrupted' }
    }
    return step
  })
  return { ...run, steps, status: steps.find(step => step.status !== 'completed')?.status ?? 'completed' }
}

function field(value: unknown, limit: number, label: string) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > limit) {
    throw new TeamStoreError(400, `Informe ${label} com até ${limit} caracteres.`)
  }
  return value.trim()
}

export async function createTeamRun(ownerId: string, project: TeamProject, goal: string, runId: string, coordinator?: 'dot'): Promise<TeamRun> {
  const ctx = context(ownerId, project?.id, runId)
  const normalizedGoal = field(goal, 2000, 'o objetivo')
  const snapshot: TeamProject = { id: project.id, ...(project.kind === 'trading' ? { kind: project.kind } : {}), name: field(project.name, 100, 'o nome do projeto'), offer: field(project.offer, 600, 'a oferta'),
    buyer: field(project.buyer, 600, 'o público'), nextAction: field(project.nextAction, 600, 'a próxima ação') }
  if (project.kind === 'trading') {
    const desk = project.desk
    snapshot.desk = { stage: desk?.stage ?? 'research', rules: desk?.rules.slice(0, 1500) ?? '', nextReview: desk?.nextReview ?? '' }
  }
  const now = new Date().toISOString()
  const run: StoredRun = { protocol: 'api', id: ctx.id, projectId: project.id, project: snapshot, goal: normalizedGoal,
    ...(coordinator ? { coordinator } : {}),
    createdAt: now, updatedAt: now, steps: TEAM_PROVIDERS.map((provider, index) => ({ provider, index, status: 'pending', attempts: 0 })) }
  const store = getStore()
  if (await writeOnce(store, ctx, ctx.manifest, run)) return visible(run)
  const saved = await readLatest(store, ctx)
  if (!saved) throw new Error('Sessão indisponível após criação.')
  if (saved.run.protocol !== 'api') throw new TeamStoreError(409, 'Esta rodada está arquivada. Abra uma nova rodada por API.')
  if (saved.run.goal !== normalizedGoal || saved.run.coordinator !== coordinator) throw new TeamStoreError(409, 'Este identificador já foi usado para outra tarefa.')
  return visible(saved.run)
}

export async function getTeamRun(ownerId: string, projectId: string, runId: string): Promise<TeamRun | null> {
  const ctx = context(ownerId, projectId, runId)
  const record = await readLatest(getStore(), ctx)
  return record ? visible(record.run) : null
}

export async function listTeamRuns(ownerId: string, projectId: string, offset = 0, limit = 20): Promise<TeamRun[]> {
  const folder = validateOwnerProject(ownerId, projectId)
  if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
    throw new TeamStoreError(400, 'Página de histórico inválida.')
  }
  const store = getStore()
  const { data, error } = await store.list(`${folder}/created`, { offset, limit, sortBy: { column: 'created_at', order: 'desc' } })
  if (error) throw error
  const runs: TeamRun[] = []
  for (let index = 0; index < data.length; index += 5) {
    const batch = await Promise.all(data.slice(index, index + 5).map(async file => {
      const id = file.name.replace(/\.json$/, '')
      if (!UUID.test(id)) throw new Error('Índice de sessões inválido.')
      const record = await readLatest(store, context(ownerId, projectId, id))
      if (!record) throw new Error('Sessão ausente do histórico.')
      return visible(record.run)
    }))
    runs.push(...batch)
  }
  return runs
}

async function update(ctx: Context, change: (run: StoredRun) => StoredRun): Promise<StoredRun> {
  const store = getStore()
  for (let attempt = 0; attempt < 8; attempt++) {
    const record = await readLatest(store, ctx)
    if (!record) throw new TeamStoreError(404, 'Sessão não encontrada.')
    const run = change(record.run)
    if (run === record.run) return run
    const revision = String(record.revision + 1).padStart(12, '0') + '.json'
    if (!FILE_REVISION.test(revision)) throw new Error('Limite de revisões excedido.')
    if (await writeOnce(store, ctx, `${ctx.revisions}/${revision}`, run)) return run
  }
  throw new TeamStoreError(409, 'A sessão recebeu outras alterações. Atualize para continuar.')
}

export async function approveTeamDelivery(ownerId: string, projectId: string, runId: string): Promise<TeamRun> {
  const saved = await update(context(ownerId, projectId, runId), run => {
    if (run.protocol !== 'api' || visible(run).status !== 'completed' || !run.steps.at(-1)?.text) {
      throw new TeamStoreError(409, 'Aguarde a entrega final do Codex antes de aprovar.')
    }
    if (run.approval) return run
    const at = new Date().toISOString()
    return { ...run, approval: { at }, updatedAt: at }
  })
  return visible(saved)
}

export async function claimTeamStep(ownerId: string, projectId: string, runId: string, retry: boolean,
  expectedStep: number, expectedAttempts?: number): Promise<TeamClaim> {
  const ctx = context(ownerId, projectId, runId)
  if (typeof retry !== 'boolean' || !Number.isInteger(expectedStep) || expectedStep < 0 || expectedStep >= TEAM_PROVIDERS.length) {
    throw new TeamStoreError(400, 'Etapa inválida.')
  }
  const token = randomUUID()
  const saved = await update(ctx, run => {
    if (run.protocol !== 'api') throw new TeamStoreError(409, 'Esta rodada está arquivada. Abra uma nova rodada por API.')
    const view = visible(run)
    const first = view.steps.find(step => step.status !== 'completed')
    if (!first || first.index > expectedStep) return run
    if (first.index < expectedStep) throw new TeamStoreError(409, 'Conclua a etapa anterior antes de continuar.')
    if (first.status === 'running') return run
    if (first.status === 'failed' || first.status === 'interrupted') {
      if (!retry) return run
      if (expectedAttempts !== first.attempts) throw new TeamStoreError(409, 'A tentativa mudou. Confira a sessão antes de retomar.')
    } else if (retry) {
      throw new TeamStoreError(409, 'Esta etapa ainda não foi iniciada.')
    }
    const startedAt = new Date().toISOString()
    const leaseUntil = new Date(Date.parse(startedAt) + LEASE_MS).toISOString()
    const steps = run.steps.map((step, i): StoredStep => i === expectedStep ?
      { index: step.index, provider: step.provider, status: 'running', token, attempts: step.attempts + 1, startedAt, leaseUntil } : step)
    return { ...run, steps, updatedAt: startedAt }
  })
  const claimed = saved.steps[expectedStep].token === token
  return { run: visible(saved), token: claimed ? token : null, step: claimed ? expectedStep : null }
}

export async function finishTeamStep(ownerId: string, projectId: string, runId: string,
  token: string, result: TeamStepResult): Promise<TeamRun> {
  const ctx = context(ownerId, projectId, runId)
  if (typeof token !== 'string' || !UUID.test(token)) throw new TeamStoreError(400, 'Tentativa inválida.')
  const saved = await update(ctx, run => {
    if (run.protocol !== 'api') throw new TeamStoreError(409, 'Esta rodada está arquivada. Abra uma nova rodada por API.')
    const step = run.steps.find(item => item.token === token)
    if (!step) throw new TeamStoreError(409, 'Outra tentativa assumiu esta etapa.')
    if (step.status !== 'running') return run
    const finishedAt = new Date().toISOString()
    const done: StoredStep = { ...step, finishedAt }
    delete done.leaseUntil
    if (result.ok) {
      done.model = field(result.model, 180, 'o modelo')
      if (typeof result.text !== 'string' || !result.text.trim()) throw new TeamStoreError(400, 'O agente não retornou texto.')
      done.text = result.text.trim().slice(0, MAX_OUTPUT)
      done.status = 'completed'
    } else {
      done.status = 'failed'
      done.error = field(result.error, 500, 'o erro da etapa')
      if (result.model) done.model = field(result.model, 180, 'o modelo')
    }
    return { ...run, steps: run.steps.map(item => item.index === step.index ? done : item), updatedAt: finishedAt }
  })
  return visible(saved)
}
