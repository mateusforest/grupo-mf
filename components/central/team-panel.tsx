'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Play, RefreshCw } from 'lucide-react'
import type { CentralProject } from '@/lib/central/types'
import type { TeamRun } from '@/lib/central/team-types'
import s from './central.module.css'
import t from './team.module.css'

const endpoint = '/api/central/equipe'
const agents = [
  { key: 'claude', name: 'Claude Code', task: 'Prepara a primeira entrega a partir da ficha e do objetivo.' },
  { key: 'grok', name: 'Grok', task: 'Revisa a entrega do Claude Code e aponta ajustes.' },
  { key: 'codex', name: 'Codex', task: 'Usa as duas entregas para consolidar o resultado final.' },
] as const
type Availability = Record<typeof agents[number]['key'], { ready: boolean, reason: string }>
type TeamStep = TeamRun['steps'][number]
type Command = { action: 'start', projectId: string, goal: string, runId: string, approveUsage: true }
  | { action: 'resume', projectId: string, runId: string, expectedStep: number, expectedAttempts: number, approveUsage: true }
type Snapshot = { runs: TeamRun[], availability: Availability }
type HistoryView = { runs: TeamRun[], expanded: boolean, more: boolean }
const pageSize = 20

const statusLabel: Record<TeamRun['status'], string> = {
  pending: 'Aguardando', running: 'Em execução', failed: 'Falhou', interrupted: 'Interrompida', completed: 'Concluída',
}
const dates = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' })
const inProgress = (run: TeamRun) => run.status === 'pending' || run.status === 'running'
const nextStep = (run: TeamRun) => run.steps.find(step => step.status !== 'completed')
const formatDate = (date: string) => dates.format(new Date(date))

async function readResponse(response: Response) {
  const result = await response.json().catch(() => null)
  if (response.status === 401 || response.redirected) throw new Error('A sessão expirou. Entre novamente no portal.')
  if (!response.ok || !result) throw new Error(result?.error || 'O portal não conseguiu consultar a equipe.')
  return result
}

async function readPage(projectId: string, offset = 0) {
  const params = new URLSearchParams({ projectId })
  if (offset) params.set('offset', String(offset))
  const response = await fetch(`${endpoint}?${params}`, { cache: 'no-store', signal: AbortSignal.timeout(12000) })
  const result = await readResponse(response) as Snapshot
  if (!result.availability || !Array.isArray(result.runs)) throw new Error('Resposta incompleta da equipe. Atualize o histórico.')
  return result
}

function appendRuns(current: TeamRun[], extra: TeamRun[]) {
  const ids = new Set(current.map(run => run.id))
  return [...current, ...extra.filter(run => !ids.has(run.id))]
}

function errorText(error: unknown) {
  return error instanceof Error && error.name === 'Error' ? error.message : 'Sem resposta do portal. Atualize o histórico para conferir a execução.'
}

function openVault() {
  const vault = document.getElementById('cofre-central')
  if (vault instanceof HTMLDetailsElement) vault.open = true
}

function StepDelivery({ step, complete }: { step: TeamStep, complete: boolean }) {
  const name = agents[step.index].name
  if (complete && step.index === 2 && step.text) return <div className={t.result}>
    <h4>Resultado final · {name}</h4><div className={t.text}>{step.text}</div>
  </div>
  return <div>
    {step.text ? <details className={t.delivery}>
      <summary>Entrega de {name} · {statusLabel[step.status]}</summary><div className={t.text}>{step.text}</div>
    </details> : <p className={s.muted}><b>{name}</b> · {statusLabel[step.status]}</p>}
    {step.error && <p className={t.stepError}>{step.error}</p>}
  </div>
}

export function TeamPanel({ project }: { project: CentralProject }) {
  const [goal, setGoal] = useState(`Prepare uma abordagem comercial para ${project.name}, revise a oferta e consolide uma mensagem para minha aprovação.`)
  const [listing, setListing] = useState<HistoryView>({ runs: [], expanded: false, more: false })
  const { runs } = listing
  const [availability, setAvailability] = useState<Availability | null>(null)
  const [checkedAt, setCheckedAt] = useState(0)
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [readError, setReadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [olderError, setOlderError] = useState('')
  const [loadingOlder, setLoadingOlder] = useState(false)
  const olderBusy = useRef(false)
  const activeOlderPages = useRef<number[]>([])
  const generation = useRef(0)
  const posting = useRef(false)
  const mounted = useRef(false)
  const draft = useRef<{ goal: string, id: string } | null>(null)

  useEffect(() => {
    const offsets = new Set<number>()
    runs.forEach((run, index) => {
      if (index >= pageSize && inProgress(run)) offsets.add(Math.floor(index / pageSize) * pageSize)
    })
    activeOlderPages.current = [...offsets]
  }, [runs])

  const refresh = useCallback(async () => {
    if (posting.current) return
    const token = ++generation.current
    setLoading(true)
    try {
      const [result, ...activePages] = await Promise.all([0, ...activeOlderPages.current].map(offset => readPage(project.id, offset)))
      if (mounted.current && token === generation.current) {
        setAvailability(result.availability)
        setListing(current => {
          if (!current.expanded || !result.runs.some(row => current.runs.some(old => old.id === row.id))) {
            return { runs: result.runs, expanded: false, more: result.runs.length === pageSize }
          }
          const updates = new Map(activePages.flatMap(page => page.runs.map(row => [row.id, row] as const)))
          return { ...current, runs: appendRuns(result.runs, current.runs.map(row => updates.get(row.id) ?? row)) }
        })
        setCheckedAt(Date.now())
        setReadError('')
      }
    } catch (error) {
      if (mounted.current && token === generation.current) setReadError(errorText(error))
    } finally {
      if (mounted.current && token === generation.current) setLoading(false)
    }
  }, [project.id])

  async function loadOlder() {
    if (olderBusy.current || !listing.more) return
    olderBusy.current = true
    setLoadingOlder(true)
    setOlderError('')
    try {
      const result = await readPage(project.id, runs.length)
      if (mounted.current) setListing(current => ({ runs: appendRuns(current.runs, result.runs), expanded: true, more: result.runs.length === pageSize }))
    } catch (error) {
      if (mounted.current) setOlderError(errorText(error))
    } finally {
      olderBusy.current = false
      if (mounted.current) setLoadingOlder(false)
    }
  }

  const working = runs.some(inProgress)
  useEffect(() => {
    mounted.current = true
    const visible = () => { if (!document.hidden) void refresh() }
    visible()
    window.addEventListener('central-provider-updated', visible)
    window.addEventListener('focus', visible)
    document.addEventListener('visibilitychange', visible)
    return () => {
      mounted.current = false
      generation.current++
      window.removeEventListener('central-provider-updated', visible)
      window.removeEventListener('focus', visible)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [refresh])

  useEffect(() => {
    if (!working) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout>
    const poll = async () => {
      if (!document.hidden) await refresh()
      if (!cancelled) timer = setTimeout(poll, 4000)
    }
    timer = setTimeout(poll, 4000)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [working, refresh])

  async function submit(command: Command) {
    if (posting.current) return
    posting.current = true
    generation.current++
    setSending(true)
    setActionError('')
    try {
      const response = await fetch(endpoint, { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(command), signal: AbortSignal.timeout(30000) })
      const result = await readResponse(response) as { run: TeamRun }
      if (result.run?.id !== command.runId) throw new Error('A resposta da execução veio incompleta. Atualize o histórico.')
      if (mounted.current) {
        setListing(current => {
          const existing = current.runs.some(run => run.id === result.run.id)
          return { ...current, runs: existing ? current.runs.map(run => run.id === result.run.id ? result.run : run) : [result.run, ...current.runs] }
        })
        if (command.action === 'start') draft.current = null
      }
    } catch (error) {
      if (mounted.current) setActionError(errorText(error))
    } finally {
      posting.current = false
      if (mounted.current) { setSending(false); void refresh() }
    }
  }

  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const objective = goal.trim()
    if (!objective) { setActionError('Escreva o objetivo da equipe.'); return }
    if (draft.current?.goal !== objective) draft.current = { goal: objective, id: crypto.randomUUID() }
    void submit({ action: 'start', projectId: project.id, goal: objective, runId: draft.current.id, approveUsage: true })
  }

  const unavailable = agents.filter(agent => !availability?.[agent.key]?.ready)
  const sameActive = runs.some(run => inProgress(run) && run.goal === goal.trim())
  const history = [...runs].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const activeRun = history.find(inProgress)
  return <section id="equipe" className={`${s.shell} ${t.team}`} aria-labelledby="team-title">
    <div className={t.header}>
      <div><h2 id="team-title">Trabalho em equipe</h2><p className={s.sub}>Claude Code, Grok e Codex trabalham em sequência na ficha de {project.name}.</p></div>
    </div>
    <ol className={t.steps} aria-label="Sequência de trabalho">{agents.map((agent, index) => {
      const step = activeRun?.steps.find(item => item.index === index)
      const availabilityNote = availability?.[agent.key]
      return <li className={t.step} key={agent.key} data-state={step?.status}>
        <strong>{agent.name}</strong><div><p>{agent.task}</p>
          {step ? <small>{statusLabel[step.status]}</small> : availabilityNote?.ready && availabilityNote.reason && <small>{availabilityNote.reason}</small>}
        </div>
      </li>
    })}</ol>
    <form className={t.form} onSubmit={start}>
      <label>Objetivo da equipe<textarea required value={goal} maxLength={2000} onChange={event => setGoal(event.target.value)} /></label>
      {!availability && !readError && <p role="status" className={s.muted}>Consultando a disponibilidade da equipe…</p>}
      {availability && unavailable.length > 0 && <div className={t.availability}>
        {unavailable.map(agent => <p key={agent.key}><b>{agent.name}</b> · {availability[agent.key]?.reason || 'Indisponível.'}</p>)}
        <a href="#cofre-central" onClick={openVault}>Abrir cofre de credenciais</a>
      </div>}
      <div className={t.actionRow}><button className={s.primary} type="submit" disabled={sending || !availability || unavailable.length > 0 || sameActive} aria-describedby="team-cost">
        <Play size={14} aria-hidden /> {sending ? 'Enviando…' : sameActive ? 'Objetivo em execução' : 'Autorizar e iniciar equipe'}
      </button><p className={s.muted} id="team-cost">Ao iniciar, você autoriza o uso de até três agentes e do ambiente de execução. Os serviços podem consumir créditos.</p></div>
    </form>
    {actionError && <p className={s.error} role="alert">{actionError}</p>}
    <div className={t.history}>
      <div className={t.historyHead}><h3>Execuções de {project.name}</h3>
        <button type="button" className={s.secondary} onClick={() => void refresh()} disabled={sending || loading}><RefreshCw size={14} aria-hidden /> Atualizar histórico</button></div>
      {readError && <p className={s.error} role="alert">{readError}</p>}
      {!history.length && availability && <p className={s.muted}>Nenhuma execução registrada para este projeto.</p>}
      <div className={t.runs}>{history.map((run, index) => {
        const step = nextStep(run)
        const delayed = step?.status === 'pending' && inProgress(run) && checkedAt - Date.parse(run.updatedAt) >= 120000
        const resumable = step && (run.status === 'failed' || run.status === 'interrupted' || delayed)
        const remainingReady = run.steps.every(item => item.status === 'completed' || availability?.[agents[item.index].key]?.ready)
        return <details className={t.run} key={run.id} open={index === 0}>
          <summary>{run.goal} <span className={t.status}>{statusLabel[run.status]}</span></summary>
          <div className={t.runBody}><div className={t.runMeta}><time dateTime={run.createdAt}>{formatDate(run.createdAt)} · Brasília</time>
            {step && inProgress(run) && <span role="status">{agents[step.index].name} · {statusLabel[step.status]}</span>}</div>
            {run.steps.map(item => <StepDelivery key={item.index} step={item} complete={run.status === 'completed'} />)}
            {delayed && <p className={s.muted}>A próxima etapa aguarda início há pelo menos dois minutos. Você pode solicitar uma nova tentativa.</p>}
            {resumable && <div className={t.actionRow}>
              <button className={s.secondary} type="button" disabled={sending || !remainingReady}
                onClick={() => void submit({ action: 'resume', projectId: project.id, runId: run.id, expectedStep: step.index, expectedAttempts: step.attempts, approveUsage: true })}>
                Retomar com {agents[step.index].name}
              </button><p className={s.muted}>A retomada usa as entregas concluídas. A nova tentativa e o ambiente podem gerar outra cobrança.</p>
            </div>}
          </div>
        </details>
      })}</div>
      {olderError && <p className={s.error} role="alert">{olderError}</p>}
      {listing.more && <button type="button" className={s.secondary} disabled={loadingOlder || sending} onClick={() => void loadOlder()}>
        {loadingOlder ? 'Carregando…' : 'Ver anteriores'}
      </button>}
    </div>
  </section>
}
