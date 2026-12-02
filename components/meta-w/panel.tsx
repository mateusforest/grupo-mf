'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { ArrowUpRight, CalendarDays, Check, Clock3, Flag, Pencil, Plus, RefreshCw, Trash2, X } from 'lucide-react'
import type { GoalState } from '@/lib/meta-w'
import { GOAL_START as start, GOAL_DEADLINE as deadline, summarize, todayInSaoPaulo } from '@/lib/meta-w'
import { CommercialPlan } from './commercial-plan'
import s from './panel.module.css'

const listing = 'https://www.paitomotors.com.br/bmw-m3-cs-2024-2024.html'
const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 0, maximumFractionDigits: 2 })
const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })
const money = (cents: number) => brl.format(cents / 100)
const dateLabel = (date: string) => date.split('-').reverse().join('/')
type FormKind = 'entry' | 'opportunity'
type Opportunity = GoalState['opportunities'][number]
type Mutation = { action: 'entry', item: GoalState['entries'][number] }
  | { action: 'setDownPayment', cents: number, previousCents: number }
  | { action: 'opportunity', item: Opportunity }
  | { action: 'updateOpportunity', item: Opportunity, previous: Opportunity }
  | { action: 'removeEntry' | 'removeOpportunity', id: string }
  | { action: 'receive', id: string, previous: Opportunity }

function centsFromInput(raw: string) {
  const value = raw.trim()
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(value)) return NaN
  const [reais, cents = ''] = value.replaceAll('.', '').split(',')
  return Number(reais) * 100 + Number(cents.padEnd(2, '0'))
}

async function callApi(body?: Mutation): Promise<GoalState> {
  const response = await fetch('/api/meta-w', {
    method: body ? 'POST' : 'GET',
    cache: 'no-store',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || !data?.state) {
    if (response.status === 401 || response.redirected) throw new Error('A sessão expirou. Entre novamente no portal.')
    throw new Error(data?.error || 'O portal não conseguiu sincronizar. Tente novamente.')
  }
  return data.state
}

function readableError(error: unknown) {
  if (error instanceof Error && error.name === 'Error') return error.message
  return 'Sem resposta do portal. Verifique sua conexão e tente novamente.'
}

function rankOpportunity(a: Opportunity, b: Opportunity) {
  if (a.stage !== b.stage) return a.stage === 'agreed' ? -1 : 1
  return b.cents / b.hours - a.cents / a.hours || a.date.localeCompare(b.date) || a.label.localeCompare(b.label, 'pt-BR')
}

// `fronts` chega pronto do servidor: o estado interno das frentes não entra no JavaScript público.
export function GoalPanel({ initial, fronts }: { initial: GoalState; fronts?: ReactNode }) {
  const [state, setState] = useState(initial)
  const [today, setToday] = useState(todayInSaoPaulo)
  const [form, setForm] = useState<FormKind | null>(null)
  const [editing, setEditing] = useState<Opportunity | null>(null)
  const [busy, setBusy] = useState(false)
  const [syncError, setSyncError] = useState('')
  const [writeError, setWriteError] = useState('')
  const [notice, setNotice] = useState('')
  const [formError, setFormError] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const version = useRef(0)
  const writing = useRef(false)
  const channel = useRef<BroadcastChannel | null>(null)
  const draft = useRef<{ signature: string, id: string } | null>(null)

  const refresh = useCallback(async () => {
    setToday(todayInSaoPaulo())
    if (writing.current) return
    const request = ++version.current
    try {
      const updated = await callApi()
      if (request !== version.current) return
      setState(updated)
      setSyncError('')
    } catch (error) {
      if (request === version.current) setSyncError(readableError(error))
    }
  }, [])

  useEffect(() => {
    const refreshVisible = () => { if (!document.hidden) void refresh() }
    if (typeof BroadcastChannel !== 'undefined') {
      channel.current = new BroadcastChannel('mf-meta-w-refresh')
      channel.current.onmessage = refreshVisible
    }
    const timer = window.setInterval(refreshVisible, 30000)
    window.addEventListener('focus', refreshVisible)
    document.addEventListener('visibilitychange', refreshVisible)
    refreshVisible()
    return () => {
      version.current++
      channel.current?.close()
      channel.current = null
      window.clearInterval(timer)
      window.removeEventListener('focus', refreshVisible)
      document.removeEventListener('visibilitychange', refreshVisible)
    }
  }, [refresh])

  useEffect(() => {
    if (form && !dialog.current?.open) dialog.current?.showModal()
  }, [form])

  function openForm(kind: FormKind, item: Opportunity | null = null) {
    draft.current = null
    setFormError('')
    setWriteError('')
    setNotice('')
    setEditing(item)
    setForm(kind)
  }

  async function save(body: Mutation, message: string, inForm = false) {
    if (writing.current) return
    writing.current = true
    ++version.current
    setBusy(true)
    setWriteError('')
    setFormError('')
    setNotice('')
    try {
      const updated = await callApi(body)
      setState(updated)
      setToday(todayInSaoPaulo())
      setNotice(message)
      setSyncError('')
      if (inForm) dialog.current?.close()
      channel.current?.postMessage('refresh')
    } catch (error) {
      const text = readableError(error)
      if (inForm) setFormError(text)
      else setWriteError(text)
    } finally {
      writing.current = false
      setBusy(false)
      // Reconcile writes from other sessions that arrived while this request was pending.
      void refresh()
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!form || writing.current) return
    const values = new FormData(event.currentTarget)
    const field = (key: string) => String(values.get(key) ?? '').trim()
    const amount = centsFromInput(field('amount'))
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 1e11) {
      setFormError('Informe um valor entre R$ 0,01 e R$ 1 bilhão. Use vírgula para os centavos.')
      return
    }
    if (!field('label') || (form === 'opportunity' && !field('nextAction'))) {
      setFormError('Preencha a descrição e os campos de texto obrigatórios.')
      return
    }
    const signature = JSON.stringify([form, ...values.entries()])
    if (draft.current?.signature !== signature) draft.current = { signature, id: editing?.id ?? crypto.randomUUID() }
    const item = { id: draft.current.id, label: field('label'), date: field('date'), cents: amount }
    if (form === 'entry') {
      if (field('direction') === 'out') item.cents = -amount
      void save({ action: 'entry', item }, 'Movimento registrado.', true)
    } else {
      const opportunity = { ...item, hours: Number(field('hours')), nextAction: field('nextAction'), stage: field('stage') as Opportunity['stage'] }
      if (editing) void save({ action: 'updateOpportunity', item: opportunity, previous: editing }, 'Oportunidade atualizada.', true)
      else void save({ action: 'opportunity', item: opportunity }, 'Oportunidade registrada.', true)
    }
  }

  function receive(item: Opportunity) {
    if (window.confirm(`Confirma que ${money(item.cents)} de “${item.label}” já entraram líquidos na conta? O lançamento será registrado em ${dateLabel(today)}. Para pagamento parcial, cancele, lance a entrada recebida e edite o valor que ainda falta receber.`)) {
      void save({ action: 'receive', id: item.id, previous: item }, 'Recebimento lançado no saldo.')
    }
  }

  function remove(action: 'removeEntry' | 'removeOpportunity', item: { id: string, label: string }) {
    const detail = action === 'removeEntry' ? 'O saldo será recalculado.' : 'As projeções serão recalculadas.'
    if (window.confirm(`Excluir “${item.label}”? ${detail}`)) void save({ action, id: item.id }, 'Registro excluído.')
  }

  const totals = summarize(state, today)
  const eligible = (item: Opportunity) => item.date >= today && item.date <= deadline
  const opportunities = [...state.opportunities].sort((a, b) => Number(eligible(b)) - Number(eligible(a)) || rankOpportunity(a, b))
  const entries = [...state.entries].reverse().sort((a, b) => b.date.localeCompare(a.date))
  const priority = opportunities.find(eligible)
  const active = today >= start && today <= deadline
  const scenarios = [
    { title: 'Em conta', detail: 'Saldo inicial e movimentos realizados', value: totals.balance },
    { title: 'Com os combinados', detail: 'Se todos os pagamentos combinados entrarem', value: totals.agreed },
    { title: 'Com as propostas', detail: 'Se as propostas também fecharem e forem pagas', value: totals.possible },
  ]

  return (
    <div className={s.panel}>
      <section className={s.hero} aria-labelledby="w-title">
        <img className={s.car} src="/api/meta-w/foto" alt="BMW M3 CS na cor Signal Green, fotografada pela Paíto Motors" />
        <div className={s.heroText}>
          <span className={s.eyebrow}><Flag size={14} /> Meta da entrada</span>
          <h1 id="w-title">Desafio <i>W</i></h1>
          <p className={s.carName}>BMW M3 CS <span>2024</span></p>
          <p className={s.muted}>Signal Green · 4.272 km</p>
          <a className={s.source} href={listing} target="_blank" rel="noreferrer">Ver na Paíto Motors <ArrowUpRight size={15} aria-hidden /></a>
        </div>
        <div className={s.deadline}><CalendarDays size={16} aria-hidden /> 25 dez 2026</div>
      </section>

      <section className={s.instrument} aria-label="Progresso da entrada">
        <div className={s.purchase}>
          <fieldset className={s.downPayment} disabled={busy}>
            <legend>Entrada-alvo</legend>
            {state.downPaymentOptionsCents?.length ? <div className={s.options}>
              {state.downPaymentOptionsCents.map(cents => <label key={cents} className={s.option}>
                <input type="radio" name="downPayment" checked={cents === state.targetCents}
                  onChange={() => void save({ action: 'setDownPayment', cents, previousCents: state.targetCents }, `Entrada-alvo atualizada para ${money(cents)}.`)} />
                <span>{money(cents)}</span>
              </label>)}
            </div> : <strong>{money(state.targetCents)}</strong>}
          </fieldset>
          <div className={s.price}><span>Preço anunciado</span><b>{state.vehiclePriceCents != null ? money(state.vehiclePriceCents) : 'A confirmar'}</b></div>
          <div className={s.price}><span>Saldo a financiar</span><b>{state.vehiclePriceCents != null ? money(totals.financingCents) : 'A confirmar'}</b></div>
          <p className={s.purchaseNote}>O saldo a financiar é o preço menos a entrada escolhida, antes de juros e taxas. A parcela depende do prazo e do custo efetivo total (CET).</p>
        </div>
        <div className={s.instrumentHead}><div><p className={s.label}>Saldo disponível para a entrada</p><strong className={s.balance}>{money(totals.balance)}</strong></div>
          <span className={s.percent}>{decimal.format(totals.progress)}%</span></div>
        <progress className={s.progress} value={totals.progress} max={100}
          aria-label="Percentual da entrada-alvo já disponível" aria-valuetext={`${decimal.format(totals.progress)}% da entrada de ${money(state.targetCents)}`} />
        <div className={s.metrics}>
          <div><span>Falta juntar para a entrada</span><b>{money(totals.gap)}</b></div>
          <div><span>Dias corridos</span><b>{totals.days}</b></div>
          <div><span>Média a juntar por dia</span><b>{totals.days > 0 ? money(totals.daily) : 'Prazo encerrado'}</b></div>
        </div>
        <p className={s.note}>A referência diária divide o que falta pelos dias corridos, incluindo hoje e 25/12.</p>
      </section>

      <div className={s.toolbar}>
        <button className={s.primary} onClick={() => openForm('entry')} disabled={busy}><Plus size={16} aria-hidden /> Lançar movimento</button>
        <button className={s.secondary} onClick={() => openForm('opportunity')} disabled={busy}><Plus size={16} aria-hidden /> Nova oportunidade</button>
        <span className={s.syncNote}>Sincronização a cada 30 s</span>
        <button className={s.refresh} onClick={() => void refresh()} disabled={busy} title="Atualizar dados do portal"><RefreshCw size={15} aria-hidden /> Atualizar</button>
      </div>
      <div aria-live="polite" aria-atomic="true">{notice && <p className={s.success}>{notice}</p>}</div>
      {(syncError || writeError) && <p role="alert" className={s.error}>{writeError || syncError}</p>}

      <div className={s.overview}>
        <section className={s.card} aria-labelledby="w-projections">
          <h2 id="w-projections">Projeções da entrada até 25/12</h2>
          <p className={s.subtitle}>Quanto fica disponível para a entrada de {money(state.targetCents)} em cada cenário.</p>
          <div className={s.scenarios}>{scenarios.map(scenario => (
            <div key={scenario.title} className={s.scenario}>
              <div className={s.scenarioLine}><h3>{scenario.title}</h3><b>{money(scenario.value)}</b></div>
              <p>{scenario.detail}</p>
              <div className={s.track} aria-hidden><span style={{ width: `${Math.min(100, Math.max(0, scenario.value / state.targetCents * 100))}%` }} /></div>
              <p className={s.scenarioGap}>{scenario.value >= state.targetCents ? 'Entrada coberta' : `Faltam ${money(state.targetCents - scenario.value)} para a entrada`}</p>
            </div>
          ))}</div>
          <p className={s.note}>Só entram nas projeções os recebimentos previstos de hoje até 25/12. Valores vencidos continuam na lista para cobrança.</p>
        </section>

        <section className={s.card} aria-labelledby="w-focus">
          <h2 id="w-focus">Onde investir tempo</h2>
          {priority ? <div className={s.focus}>
            <span className={s.label}>Próxima ação sugerida</span>
            <h3>{priority.nextAction}</h3>
            <p>{priority.label} · {money(priority.cents / priority.hours)}/h estimados</p>
          </div> : <div className={s.focus}>
            <span className={s.label}>Primeira ação</span>
            <h3>Revise quem já tem pagamento combinado.</h3>
            <p>Confirme com cada cliente o valor líquido e a data prevista. Registre o próximo contato.</p>
          </div>}
          <CommercialPlan today={today} gap={totals.gap} opportunities={state.opportunities} />
        </section>
      </div>

      {fronts}

      <section className={s.card} aria-labelledby="w-opportunities">
        <div className={s.sectionHead}><div><h2 id="w-opportunities">Oportunidades</h2>
          <p className={s.subtitle}>Combinados no prazo vêm primeiro. Em cada etapa, a prioridade é o maior valor líquido por hora restante.</p></div>
          <button className={s.smallBtn} onClick={() => openForm('opportunity')} disabled={busy}><Plus size={15} aria-hidden /> Adicionar</button></div>
        {opportunities.length === 0 ? <p className={s.empty}>Nenhuma oportunidade registrada. Comece por uma cobrança existente ou por uma proposta com valor e data.</p> :
          <ul className={s.records}>{opportunities.map(item => (
            <li key={item.id} className={s.record}>
              <div className={s.recordInfo}><div className={s.tags}><span className={item.stage === 'agreed' ? s.agreedTag : s.tag}>{item.stage === 'agreed' ? 'Combinado' : 'Proposta'}</span>
                {item.date < today ? <span className={s.late}>Vencida</span> : item.date > deadline && <span className={s.tag}>Após 25/12</span>}</div>
                <h3>{item.label}</h3><p>{item.nextAction}</p><small><CalendarDays size={13} aria-hidden /> {dateLabel(item.date)} <Clock3 size={13} aria-hidden /> {decimal.format(item.hours)} h · {money(item.cents / item.hours)}/h</small></div>
              <div className={s.recordSide}><b>{money(item.cents)}</b><div className={s.rowActions}>
                <button disabled={busy || !active} className={s.smallBtn} onClick={() => receive(item)}><Check size={14} aria-hidden /> Recebido</button>
                <button disabled={busy} className={s.iconBtn} onClick={() => openForm('opportunity', item)} aria-label={`Editar oportunidade ${item.label}`} title="Editar oportunidade"><Pencil size={14} aria-hidden /></button>
                <button disabled={busy} className={s.iconBtn} onClick={() => remove('removeOpportunity', item)} aria-label={`Excluir oportunidade ${item.label}`}><Trash2 size={15} aria-hidden /></button>
              </div></div>
            </li>
          ))}</ul>}
      </section>

      <section className={s.card} aria-labelledby="w-history">
        <div className={s.sectionHead}><div><h2 id="w-history">Histórico do saldo</h2><p className={s.subtitle}>Entradas e saídas líquidas que você confirmou.</p></div>
          <button className={s.smallBtn} onClick={() => openForm('entry')} disabled={busy}><Plus size={15} aria-hidden /> Lançar</button></div>
        <ul className={s.records}>{entries.map(item => <li key={item.id} className={s.record}><div className={s.recordInfo}><h3>{item.label}</h3><p>{dateLabel(item.date)} · {item.cents < 0 ? 'Saída' : 'Entrada'}</p></div>
          <div className={s.rowActions}><b className={item.cents < 0 ? s.outgoing : s.incoming}>{item.cents > 0 ? '+' : ''}{money(item.cents)}</b><button disabled={busy} className={s.iconBtn} onClick={() => remove('removeEntry', item)} aria-label={`Excluir movimento ${item.label}`}><Trash2 size={15} aria-hidden /></button></div></li>)}
          <li className={s.record}><div className={s.recordInfo}><h3>Saldo inicial informado</h3><p>{dateLabel(start)}</p></div><b>{money(state.openingCents)}</b></li>
        </ul>
      </section>

      {form && <dialog ref={dialog} className={s.dialog} aria-labelledby="w-form-title" onClose={() => setForm(null)} onCancel={event => { if (writing.current) event.preventDefault() }}>
        <div className={s.sectionHead}><h2 id="w-form-title">{form === 'entry' ? 'Lançar movimento' : editing ? 'Editar oportunidade' : 'Nova oportunidade'}</h2>
          <button className={s.iconBtn} type="button" disabled={busy} aria-label="Fechar" onClick={() => dialog.current?.close()}><X size={18} aria-hidden /></button></div>
        <form onSubmit={submit} className={s.form}>
          <fieldset disabled={busy}>
            <label>Descrição<input name="label" defaultValue={editing?.label} maxLength={120} required autoFocus placeholder={form === 'entry' ? 'Ex.: sinal recebido do cliente' : 'Ex.: piloto de tour 3D'} /></label>
            <div className={s.fields}>
              {form === 'entry' ? <label>Tipo<select name="direction" aria-label="Tipo"><option value="in">Entrada</option><option value="out">Saída</option></select></label> :
                <label>Etapa<select name="stage" aria-label="Etapa" defaultValue={editing?.stage ?? 'proposal'}><option value="proposal">Proposta</option><option value="agreed">Combinado</option></select></label>}
              <label>Valor líquido (R$)<input name="amount" type="text" inputMode="decimal" defaultValue={editing ? decimal.format(editing.cents / 100) : undefined} required placeholder="0,00" maxLength={22} /></label>
            </div>
            <div className={s.fields}>
              <label>{form === 'entry' ? 'Data do movimento' : 'Recebimento previsto'}<input type="date" name="date" min={start} max={form === 'entry' ? (today < deadline ? today : deadline) : undefined} defaultValue={editing?.date ?? (form === 'entry' && today > deadline ? deadline : today)} required /></label>
              {form === 'opportunity' && <label>Horas restantes<input type="number" name="hours" defaultValue={editing?.hours} step="0.01" min="0.01" max="1000" required placeholder="Ex.: 2" /></label>}
            </div>
            {form === 'opportunity' && <label>Próxima ação<input name="nextAction" defaultValue={editing?.nextAction} maxLength={200} required placeholder="Ex.: apresentar o piloto à responsável pela obra" /></label>}
            <p className={s.note}>{form === 'entry' ? 'Use o valor que efetivamente entrou ou saiu da conta.' : 'Desconte os custos da entrega. A data prevista define se o valor entra na projeção.'}</p>
            {formError && <p role="alert" className={s.error}>{formError}</p>}
            <button type="submit" className={s.primary}>{busy ? 'Salvando…' : 'Salvar registro'}</button>
          </fieldset>
        </form>
      </dialog>}
    </div>
  )
}
