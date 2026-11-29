'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, ArrowUpRight, CalendarDays, ChevronRight, Plus, RefreshCw, X } from 'lucide-react'
import type { CentralState, CentralLead, CentralProject, LeadData, ProjectDetails } from '@/lib/central/types'
import { GOAL_DEADLINE, todayInSaoPaulo } from '@/lib/meta-w'
import { commercialPriority, featuredIds, operationSteps } from '@/lib/central/portfolio'
import { ProviderPanel } from './provider-panel'
import { TeamPanel } from './team-panel'
import { TradeDeskPanel } from './trade-desk-panel'
import s from './central.module.css'

type Readiness = CentralProject['readiness']
type Stage = CentralLead['stage']
type Command = { action: 'startOperation', projectId: string }
  | { action: 'operationStep', projectId: string, step: number, done: boolean }
  | { action: 'saveLead', lead: LeadData, previous?: CentralLead }
  | { action: 'addProject', project: CentralProject }
  | { action: 'editProject', id: string, changes: ProjectDetails, previous: ProjectDetails }
  | { action: 'transfer', id: string, previous: CentralLead, cents: number, date: string, hours: number }
type OpenForm = { kind: 'lead', project: CentralProject, previous?: CentralLead, id: string }
  | { kind: 'transfer', project: CentralProject, previous: CentralLead }
  | { kind: 'project', project: CentralProject, creating?: boolean }

const readinessLabel: Record<Readiness, string> = { sell: 'Pronto para vender', qualify: 'A qualificar', park: 'Em espera' }
const stageLabel: Record<Stage, string> = { contact: 'Em contato', proposal: 'Proposta', agreed: 'Combinado', closed: 'Encerrado' }
const goalLabel: Record<CentralLead['goalStatus'], string> = {
  none: '', proposal: 'Proposta na Meta W', agreed: 'Combinado na Meta W', received: 'Recebido na Meta W', removed: 'Removido da Meta W',
}
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 0, maximumFractionDigits: 2 })
const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })
const money = (value: number) => currency.format(value / 100)
const dateLabel = (value: string) => value.split('-').reverse().join('/')
const byNextContact = (a: CentralLead, b: CentralLead) => a.nextContact.localeCompare(b.nextContact) || a.contact.localeCompare(b.contact, 'pt-BR')

async function centralRequest(command?: Command): Promise<CentralState> {
  const response = await fetch('/api/central', {
    method: command ? 'POST' : 'GET', cache: 'no-store',
    headers: command ? { 'Content-Type': 'application/json' } : undefined,
    body: command ? JSON.stringify(command) : undefined, signal: AbortSignal.timeout(15000),
  })
  const data = await response.json().catch(() => null)
  if (response.redirected || response.status === 401) throw new Error('Sua sessão expirou. Entre novamente no portal.')
  if (!response.ok || !data?.state) throw new Error(data?.error || 'O portal não conseguiu carregar a central. Tente novamente.')
  return data.state
}

function errorText(error: unknown) {
  return error instanceof Error && error.name === 'Error' ? error.message : 'Sem resposta do portal. Verifique a conexão e tente novamente.'
}

function parseMoney(raw: string) {
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(raw)) return NaN
  const [reais, cents = ''] = raw.replaceAll('.', '').split(',')
  return Number(reais) * 100 + Number(cents.padEnd(2, '0'))
}

function referenceUrl(reference?: string) {
  if (!reference) return
  if (/^https?:\/\//i.test(reference) || /^\/(?!\/)/.test(reference)) return reference
}

export function CommercialCenter({ initial, view, signals, initialProject }: { initial: CentralState; view?: string; initialProject?: string; signals: Record<string, { health: string | null; checked: string | null; received: string | null }> }) {
  const [state, setState] = useState(initial)
  const [today, setToday] = useState(todayInSaoPaulo)
  const [filter, setFilter] = useState<Readiness | 'all' | 'trading'>(view === 'mesas' ? 'trading' : 'all')
  const [selectedId, setSelectedId] = useState(initialProject ?? (view === 'mesas' ? 'mesas-de-trade' : ''))
  const [form, setForm] = useState<OpenForm | null>(null)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [loadError, setLoadError] = useState('')
  const [formError, setFormError] = useState('')
  const editing = useRef(false)
  const version = useRef(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const centralChannel = useRef<BroadcastChannel | null>(null)
  const goalChannel = useRef<BroadcastChannel | null>(null)

  const refresh = useCallback(async () => {
    setToday(todayInSaoPaulo())
    if (editing.current) return
    const request = ++version.current
    try {
      const updated = await centralRequest()
      if (request === version.current) { setState(updated); setLoadError('') }
    } catch (error) {
      if (request === version.current) setLoadError(errorText(error))
    }
  }, [])

  useEffect(() => {
    const visible = () => { if (!document.hidden) void refresh() }
    if (typeof BroadcastChannel !== 'undefined') {
      centralChannel.current = new BroadcastChannel('mf-central-refresh')
      goalChannel.current = new BroadcastChannel('mf-meta-w-refresh')
      centralChannel.current.onmessage = visible
      goalChannel.current.onmessage = visible
    }
    const timer = window.setInterval(visible, 30000)
    document.addEventListener('visibilitychange', visible)
    window.addEventListener('focus', visible)
    visible()
    return () => {
      version.current++
      centralChannel.current?.close()
      goalChannel.current?.close()
      centralChannel.current = null
      goalChannel.current = null
      window.clearInterval(timer)
      window.removeEventListener('focus', visible)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [refresh])

  useEffect(() => {
    if (form && !dialog.current?.open) dialog.current?.showModal()
  }, [form])

  const ordered = [...featuredIds.flatMap(id => state.projects.filter(p => p.id === id)), ...state.projects.filter(p => !featuredIds.includes(p.id))]
  const projects = ordered.filter(item => filter === 'all' || item.readiness === filter || (filter === 'trading' && item.kind === 'trading'))
  const selected = projects.find(item => item.id === selectedId) ?? projects[0]
  const archive = projects.filter(p => p.archivedDevelopment)
  const active = projects.filter(p => !p.archivedDevelopment)
  const source = commercialPriority.find(p => p.id === selected?.id)
  const operation = selected && state.operations?.[selected.id]
  const signal = selected && signals[selected.id]
  function choose(id: string) {
    setFilter('all')
    setSelectedId(id)
    document.getElementById('central-projects')?.scrollIntoView({ block: 'start' })
  }
  const leads = state.leads.filter(item => item.projectId === selected?.id).sort(byNextContact)
  const due = state.leads.filter(item => item.stage !== 'closed' && item.nextContact <= today).sort(byNextContact)
  const reference = referenceUrl(selected?.reference)
  const { goal } = state

  function open(next: OpenForm) {
    setFormError('')
    setNotice('')
    setForm(next)
  }

  function addProject() {
    open({ kind: 'project', creating: true, project: { id: `privado-${crypto.randomUUID()}`, name: '', offer: '', buyer: '', nextAction: '', readiness: 'qualify', evidence: '' } })
  }

  function editLead(lead: CentralLead) {
    const project = state.projects.find(item => item.id === lead.projectId)
    if (!project) return
    if (filter !== 'all' && filter !== project.readiness) setFilter(project.readiness)
    setSelectedId(project.id)
    open({ kind: 'lead', project, id: lead.id, previous: lead })
  }

  async function save(command: Command) {
    if (editing.current) return
    editing.current = true
    ++version.current
    setSaving(true)
    setNotice('')
    setFormError('')
    try {
      const updated = await centralRequest(command)
      setState(updated)
      setLoadError('')
      if (command.action === 'editProject' || command.action === 'addProject') {
        setSelectedId(command.action === 'addProject' ? command.project.id : command.id)
        if (filter !== 'all') setFilter(command.action === 'addProject' ? command.project.readiness : command.changes.readiness)
      }
      const messages = { startOperation: 'Plano de operação iniciado.', operationStep: 'Etapa atualizada.', transfer: 'Oportunidade prevista adicionada à Meta W.', editProject: 'Ficha comercial atualizada.', addProject: 'Ficha adicionada à carteira.', saveLead: 'Acompanhamento salvo.' }
      setNotice(messages[command.action])
      dialog.current?.close()
      centralChannel.current?.postMessage('refresh')
      if (command.action === 'transfer') goalChannel.current?.postMessage('refresh')
    } catch (error) {
      if (command.action === 'startOperation' || command.action === 'operationStep') setLoadError(errorText(error))
      else setFormError(errorText(error))
    } finally {
      editing.current = false
      setSaving(false)
      void refresh()
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!form || editing.current) return
    const fields = new FormData(event.currentTarget)
    const value = (name: string) => String(fields.get(name) ?? '').trim()
    if (form.kind === 'project') {
      const { offer, buyer, nextAction, readiness } = form.project
      const changes = { offer: value('offer'), buyer: value('buyer'), nextAction: value('nextAction'), readiness: value('readiness') as Readiness }
      if (!changes.offer || !changes.buyer || !changes.nextAction) {
        setFormError('Informe a oferta, quem compra e a próxima ação da ficha.')
        return
      }
      if (form.creating) {
        if (!value('name')) { setFormError('Informe o nome do projeto ou da mesa.'); return }
        void save({ action: 'addProject', project: { ...form.project, ...changes, name: value('name'), evidence: value('evidence') } })
      } else {
        void save({ action: 'editProject', id: form.project.id, previous: { offer, buyer, nextAction, readiness }, changes })
      }
      return
    }
    if (form.kind === 'transfer') {
      const cents = parseMoney(value('amount'))
      if (!Number.isSafeInteger(cents) || cents < 1 || cents > 1e11) {
        setFormError('Informe um valor positivo e use vírgula para os centavos.')
        return
      }
      void save({ action: 'transfer', id: form.previous.id, previous: form.previous, cents, date: value('date'), hours: Number(value('hours')) })
      return
    }
    if (!value('contact') || !value('nextAction')) {
      setFormError('Informe o contato e a próxima ação.')
      return
    }
    const stage = form.previous && form.previous.goalStatus !== 'none' ? form.previous.stage : value('stage') as Stage
    const lead = { id: form.id, projectId: form.project.id, contact: value('contact'), nextContact: value('nextContact'), nextAction: value('nextAction'), notes: value('notes'), stage }
    void save({ action: 'saveLead', lead, previous: form.previous })
  }

  return (
    <div className={`${s.central} ${s.stack}`}>
      <header className={s.top}>
        <div><h1>Central comercial</h1></div>
        <nav className={s.actions} aria-label="Áreas relacionadas">
          <a className={s.navLink} href="/central?visao=mesas#central-projects">Mesas de trade</a>
          <a className={s.navLink} href={`/central?visao=chaves&projeto=${encodeURIComponent(selected?.id ?? '')}#cofre-central`}>Chaves de API</a>
          <a className={s.navLink} href="/empresa">Empresa digital <ArrowUpRight size={14} aria-hidden /></a>
          <a className={s.navLink} href="/metricas">Métricas <ArrowUpRight size={14} aria-hidden /></a>
        </nav>
      </header>

      <section className={s.hero} aria-labelledby="central-goal">
        <img className={s.car} src="/api/meta-w/foto" alt="BMW M3 CS Signal Green, fotografada pela Paíto Motors" />
        <div className={s.heroBody}>
          <div className={s.spread}><h2 id="central-goal">Entrada da BMW M3 CS</h2><a className={s.metaLink} href="/meta-w">Abrir Meta W <ArrowUpRight size={14} aria-hidden /></a></div>
          <div className={s.heroStats}><strong>{money(goal.balanceCents)}</strong><span>disponíveis de {money(goal.targetCents)}</span></div>
          <progress className={s.progress} value={goal.progress} max={100} aria-label="Progresso da entrada" aria-valuetext={`${decimal.format(goal.progress)}% da entrada`} />
          <p className={s.muted}>{decimal.format(goal.progress)}% da entrada · Faltam {money(goal.gapCents)} até {dateLabel(GOAL_DEADLINE)}.</p>
        </div>
      </section>

      {loadError && <p role="alert" className={s.error}>{loadError} <button type="button" className={s.plainBtn} onClick={() => void refresh()}><RefreshCw size={13} aria-hidden /> Atualizar</button></p>}
      <div className={s.feedback} aria-live="polite" aria-atomic="true">{notice && <p className={s.message}>{notice}</p>}</div>

      <section className={s.shell} aria-labelledby="priority-title">
        <h2 id="priority-title">Potencial de faturamento até 25/12</h2>
        <p className={s.sub}>Ordem comercial sugerida pela oferta demonstrável, pelo comprador identificado e pelo trabalho até o primeiro recebimento. Valores e demanda ainda exigem validação.</p>
        <ol className={s.ranking}>{commercialPriority.filter(item => state.projects.some(p => p.id === item.id)).map(item => <li key={item.id}>
          <button type="button" onClick={() => choose(item.id)}>{state.projects.find(p => p.id === item.id)?.name}</button>
          <span>{item.reason}</span>
        </li>)}</ol>
      </section>

      <section className={s.shell} aria-labelledby="central-projects">
        <div className={s.sectionHead}><div><h2 id="central-projects">Carteira de projetos</h2><p className={s.sub}>Selecione um projeto para ver a oferta e seus contatos.</p></div>
          <button type="button" className={s.secondary} onClick={addProject}><Plus size={15} aria-hidden /> Cadastrar projeto ou mesa</button></div>
        <div className={s.browser}>
          <div className={s.sidebar}>
            <label className={s.selectLabel}>Filtrar carteira<select className={s.filterSelect} aria-label="Filtrar carteira" value={filter} onChange={event => setFilter(event.target.value as typeof filter)}>
              <option value="all">Todos os projetos ({state.projects.length})</option>
              <option value="trading">Mesas de trade ({state.projects.filter(item => item.kind === 'trading').length})</option>
              {(Object.keys(readinessLabel) as Readiness[]).map(key => <option key={key} value={key}>{readinessLabel[key]} ({state.projects.filter(item => item.readiness === key).length})</option>)}
            </select></label>
            <ul className={s.projectList} aria-label="Projetos">{active.map(project => <li key={project.id}>
              <button className={s.projectBtn} type="button" aria-pressed={project.id === selected?.id} onClick={() => setSelectedId(project.id)}>{project.name}<ChevronRight size={15} aria-hidden /></button>
            </li>)}</ul>
            {archive.length > 0 && <details className={s.archive}><summary>Arquivo · Em desenvolvimento ({archive.length})</summary>
              <ul className={s.projectList}>{archive.map(p => <li key={p.id}><button type="button" className={s.projectBtn}
                aria-pressed={p.id === selected?.id} onClick={() => setSelectedId(p.id)}>{p.name}</button></li>)}</ul>
            </details>}

          </div>
          {selected ? <article className={s.projectBody} aria-label="Projeto selecionado">
            <span className={s.pill}>{readinessLabel[selected.readiness]}</span>
            <h3>{selected.name}</h3>
            <dl className={s.commercialFacts}>
              <div><dt>{selected.kind === 'trading' ? 'Atividade' : 'O que vender'}</dt><dd>{selected.offer}</dd></div>
              <div><dt>{selected.kind === 'trading' ? 'Contraparte' : 'Para quem'}</dt><dd>{selected.buyer}</dd></div>
              <div><dt>Próximo passo</dt><dd>{selected.nextAction}</dd></div>
            </dl>
            {reference === '/api/central/material' && <a href={reference} target="_blank" rel="noreferrer" aria-label="Ampliar a prancha de apresentação em uma nova aba">
              <img className={s.sampleImage} src={reference} alt="Prancha do conceito com vistas externas, rotor e indicação do fluxo de ar" loading="lazy" />
            </a>}
            <dl className={s.detail}><div><dt>Evidência disponível</dt><dd>{selected.evidence}</dd></div></dl>
            <div className={s.actions}>
              <button type="button" className={s.primary} onClick={() => open({ kind: 'lead', project: selected, id: crypto.randomUUID() })}><Plus size={15} aria-hidden /> Adicionar contato</button>
              <button type="button" className={s.secondary} onClick={() => open({ kind: 'project', project: selected })}>Editar ficha</button>
              {selected.id === 'central-de-trading' && <a className={s.secondary} href="/central-trading">Abrir Central Trading</a>}
              {selected.id === 'editormf' && <a className={s.secondary} href="/editor-mf">Abrir Editor MF</a>}
              {reference && <a href={reference} className={s.plainBtn} target="_blank" rel="noreferrer">Abrir referência <ArrowUpRight size={13} aria-hidden /></a>}
            </div>
          </article> : <p className={s.empty}>Nenhum projeto nesta etapa.</p>}
        </div>
      </section>

      {selected && <section className={s.shell} aria-labelledby="operation-title">
        <div className={s.sectionHead}><h2 id="operation-title">Mesa de operação · {selected.name}</h2>
        </div>
        <p className={s.sub}>{operation ? 'Plano iniciado em ' + new Date(operation.started).toLocaleDateString('pt-BR') + ' · ' + operation.done.length + ' de 4 etapas concluídas.' : 'Revise o objetivo e clique em Iniciar operação para enviar a ficha à equipe.'}</p>
        <dl className={s.commercialFacts}>
          <div><dt>Arquivos e marketing</dt><dd>{source?.material ?? selected.evidence}</dd>
            {source?.source && <a href={'https://github.com/mateusforest/' + source.source} target="_blank" rel="noreferrer">Abrir repositório</a>}
          </div>
          <div><dt>Métricas e integrações</dt><dd>{signal?.received ? 'Telemetria recebida em ' + new Date(signal.received).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : 'Sem relatório de telemetria confirmado.'}</dd>
            {signal?.checked && <small>Site: {signal.health} · {new Date(signal.checked).toLocaleDateString('pt-BR')}</small>}
            <a href="/metricas">Consultar indicadores</a>
          </div>
          <div><dt>Execução por API</dt><dd>Claude prepara a primeira entrega. Codex revisa e salva o resultado nesta mesa.</dd><a href="#equipe">Ver conexões e briefing</a></div>
        </dl>
        <figure className={s.funnel}>
          <figcaption>Contatos por etapa · {leads.length} registrados</figcaption>
          {(Object.keys(stageLabel) as Stage[]).map(stage => {
            const count = leads.filter(lead => lead.stage === stage).length
            return <div key={stage}><span>{stageLabel[stage]}</span><meter min={0} max={Math.max(leads.length, 1)} value={count} aria-label={stageLabel[stage]} /><b>{count}</b></div>
          })}
        </figure>
        {operation && <fieldset className={s.checklist} disabled={saving}><legend>Plano de trabalho</legend>{operationSteps.map((label, step) =>
          <label key={label}><input type="checkbox" checked={operation.done.includes(step)}
            onChange={e => void save({ action: 'operationStep', projectId: selected.id, step, done: e.target.checked })} />{label}</label>)}</fieldset>}
        <TeamPanel key={`equipe-${selected.id}`} project={selected} onOperationStarted={refresh} />
        <ProviderPanel key={selected.id} project={selected} initiallyOpen={view === 'chaves'} />
      </section>}

      <section className={s.shell} aria-labelledby="central-agenda">
        <div className={s.sectionHead}><h2 className={s.sectionTitle} id="central-agenda"><CalendarDays size={19} aria-hidden /> Contatos para hoje</h2><span className={s.muted}>{dateLabel(today)}</span></div>
        {due.length ? <ul className={s.agenda}>{due.map(lead => <li key={lead.id} className={s.record}>
          <div className={s.recordInfo}><h3>{lead.contact}</h3><p>{lead.nextAction}</p>
            <small>{state.projects.find(item => item.id === lead.projectId)?.name} · <span className={lead.nextContact < today ? s.late : undefined}>{lead.nextContact < today ? `Pendente desde ${dateLabel(lead.nextContact)}` : 'Hoje'}</span></small></div>
          <button className={s.secondary} type="button" onClick={() => editLead(lead)}>Abrir contato <ChevronRight size={14} aria-hidden /></button>
        </li>)}</ul> : <p className={s.empty}>Nenhum retorno vencido ou marcado para hoje.</p>}
      </section>

      {selected && <>
        {selected.kind === 'trading' && <TradeDeskPanel key={`mesa-${selected.id}`} project={selected} state={state} onSaved={updated => {
          version.current++
          setState(updated)
          centralChannel.current?.postMessage('refresh')
          goalChannel.current?.postMessage('refresh')
        }} />}
        <section className={s.shell} aria-labelledby="central-contacts">
          <div className={s.sectionHead}><div><h2 id="central-contacts">Contatos de {selected.name}</h2><p className={s.sub}>Acompanhamentos em ordem de próximo contato.</p></div></div>
          {leads.length ? <ul className={s.records}>{leads.map(lead => <li className={s.record} key={lead.id}>
            <div className={s.recordInfo}><h3>{lead.contact}</h3><p>{lead.nextAction}</p>
              <small>Próximo contato em {dateLabel(lead.nextContact)}</small>
              {lead.notes && <p className={s.noteText}>{lead.notes}</p>}
              <div className={s.tags}><span className={s.pill}>{stageLabel[lead.stage]}</span>{lead.goalStatus !== 'none' && <a href="/meta-w" className={s.metaLink}>{goalLabel[lead.goalStatus]} <ArrowUpRight size={13} aria-hidden /></a>}</div>
            </div>
            <div className={`${s.actions} ${s.recordSide}`}>
              <button type="button" className={s.secondary} onClick={() => editLead(lead)} aria-label={`Editar contato ${lead.contact}`}>Editar</button>
              {lead.goalStatus === 'none' && (lead.stage === 'proposal' || lead.stage === 'agreed') && today <= GOAL_DEADLINE && <button type="button" className={s.secondary}
                onClick={() => open({ kind: 'transfer', project: selected, previous: lead })}>Levar à Meta W <ArrowRight size={13} aria-hidden /></button>}
            </div>
          </li>)}</ul> : <p className={s.empty}>Este projeto ainda não tem contatos registrados.</p>}
        </section>
      </>}

      {form && <dialog className={s.dialog} ref={dialog} aria-labelledby="central-form-title" onCancel={event => { if (editing.current) event.preventDefault() }} onClose={() => setForm(null)}>
        <div className={s.sectionHead}><h2 id="central-form-title">{form.kind === 'project' ? form.creating ? 'Cadastrar projeto ou mesa' : 'Editar ficha comercial' : form.kind === 'transfer' ? 'Prever entrada na Meta W' : form.previous ? 'Editar contato' : 'Adicionar contato'}</h2>
          <button type="button" disabled={saving} className={s.secondary} aria-label="Fechar" onClick={() => dialog.current?.close()}><X size={15} aria-hidden /></button></div>
        {form.project.name && <p className={s.sub}>{form.project.name}{form.kind === 'transfer' ? ` · ${form.previous.contact}` : ''}</p>}
        <form className={s.form} onSubmit={submit}><fieldset disabled={saving}>
          {form.kind === 'project' ? <>
            {form.creating && <>
              <label>Nome<input name="name" autoFocus required maxLength={100} placeholder="Nome do projeto ou da mesa" /></label>
              <label>Tipo de ficha<select aria-label="Tipo de ficha" value={form.project.kind ?? 'project'} onChange={event => setForm({ ...form, project: { ...form.project, kind: event.target.value === 'trading' ? 'trading' : undefined } })}>
                <option value="project">Projeto comercial</option><option value="trading">Mesa proprietária</option>
              </select></label>
            </>}
            <label>{form.project.kind === 'trading' ? 'Descrição da mesa' : 'Oferta'}<textarea name="offer" autoFocus={!form.creating} required maxLength={600} defaultValue={form.project.offer} /></label>
            <label>{form.project.kind === 'trading' ? 'Contraparte' : 'Quem compra'}<textarea name="buyer" required maxLength={600} defaultValue={form.project.buyer} /></label>
            <label>Próxima ação<textarea name="nextAction" required maxLength={600} defaultValue={form.project.nextAction} /></label>
            <label>Prontidão<select name="readiness" aria-label="Prontidão" defaultValue={form.project.readiness}>
              {(Object.keys(readinessLabel) as Readiness[]).map(key => <option key={key} value={key}>{readinessLabel[key]}</option>)}
            </select></label>
            {form.creating && <label>Material de referência (opcional)<textarea name="evidence" maxLength={1000} placeholder="Documento, demonstração ou evidência disponível" /></label>}
          </> : form.kind === 'lead' ? <>
            <label>Contato ou decisor<input autoFocus required maxLength={120} name="contact" defaultValue={form.previous?.contact} placeholder="Nome e empresa" /></label>
            <div className={s.pair}>
              <label>Etapa<select name="stage" aria-label="Etapa" disabled={!!form.previous && form.previous.goalStatus !== 'none'} defaultValue={form.previous?.stage ?? 'contact'}>
                {(Object.keys(stageLabel) as Stage[]).map(stage => <option key={stage} value={stage}>{stageLabel[stage]}</option>)}
              </select></label>
              <label>Próximo contato<input required name="nextContact" type="date" defaultValue={form.previous?.nextContact ?? today} /></label>
            </div>
            <label>Próxima ação<input required name="nextAction" maxLength={200} defaultValue={form.previous?.nextAction} placeholder="O que precisa acontecer na próxima conversa?" /></label>
            <label>Notas (opcional)<textarea name="notes" maxLength={500} defaultValue={form.previous?.notes} /></label>
            {form.previous && form.previous.goalStatus !== 'none' && <p className={s.muted}>Você acompanha a etapa financeira deste contato na <a className={s.metaLink} href="/meta-w">Meta W</a>.</p>}
          </> : <>
            <p className={s.muted}>A previsão entra nos cenários da Meta W. O saldo disponível muda quando você confirmar o recebimento.</p>
            <label>Valor líquido previsto (R$)<input name="amount" autoFocus required inputMode="decimal" placeholder="0,00" maxLength={22} /></label>
            <div className={s.pair}><label>Recebimento previsto<input name="date" type="date" min={today} max={GOAL_DEADLINE} required /></label>
              <label>Horas de trabalho restantes<input name="hours" type="number" min="0.01" step="0.01" max="1000" required /></label></div>
          </>}
          {formError && <p className={s.error} role="alert">{formError}</p>}
          <div className={s.actions}><button type="button" className={s.secondary} onClick={() => dialog.current?.close()}>Cancelar</button>
            <button type="submit" className={s.primary}>{saving ? 'Salvando…' : form.kind === 'project' ? 'Salvar ficha' : form.kind === 'lead' ? 'Salvar contato' : 'Adicionar previsão'}</button></div>
        </fieldset></form>
      </dialog>}
    </div>
  )
}
