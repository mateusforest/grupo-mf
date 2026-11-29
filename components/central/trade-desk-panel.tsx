'use client'

import { useRef, useState, type FormEvent } from 'react'
import { CalendarDays, Pencil, Plus } from 'lucide-react'
import type { CentralProject, CentralState, DeskProfile as Desk } from '@/lib/central/types'
import { GOAL_DEADLINE, GOAL_START, todayInSaoPaulo } from '@/lib/meta-w'
import s from './central.module.css'
import d from './trade-desk.module.css'

const stages: Record<Desk['stage'], string> = { research: 'Em pesquisa', demo: 'Demonstração', evaluation: 'Em avaliação', funded: 'Conta financiada', closed: 'Encerrada' }
type EntryCommand = { action: 'tradeEntry'; projectId: string; id: string; kind: 'fee' | 'payout'; amountCents: number; date: string; description: string }
type DeskCommand = { action: 'saveDesk'; projectId: string; previous: Desk; changes: Desk }
type EntryForm = { id: string; kind: 'fee' | 'payout'; amount: string; date: string; description: string }
const initial: Desk = { stage: 'research', rules: '', nextReview: '' }
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const money = (cents: number) => currency.format(cents / 100)
const dateLabel = (date: string) => date.split('-').reverse().join('/')
const sameDesk = (a: Desk, b: Desk) => a.stage === b.stage && a.rules === b.rules && a.nextReview === b.nextReview

function amountInCents(value: string) {
  const raw = value.trim()
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(raw)) return NaN
  const [units, cents = ''] = raw.replaceAll('.', '').split(',')
  return Number(units) * 100 + Number(cents.padEnd(2, '0'))
}

class DeskSaveError extends Error {
  readonly status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

async function centralRequest(command?: EntryCommand | DeskCommand): Promise<CentralState> {
  const reply = await fetch('/api/central', { method: command ? 'POST' : 'GET', cache: 'no-store',
    headers: command ? { 'Content-Type': 'application/json' } : undefined, body: command ? JSON.stringify(command) : undefined,
    signal: AbortSignal.timeout(15000) })
  const result = await reply.json().catch(() => null)
  if (reply.redirected || reply.status === 401) throw new DeskSaveError(401, 'Sua sessão expirou. Entre novamente no portal.')
  if (!reply.ok || !result?.state) throw new DeskSaveError(reply.ok ? 502 : reply.status, result?.error || 'O portal não confirmou o registro.')
  return result.state
}

export function TradeDeskPanel({ project, state, onSaved }: { project: CentralProject; state: CentralState; onSaved: (state: CentralState) => void }) {
  const current = state.tradeDesks?.[project.id] ?? initial
  const entries = (state.tradeEntries ?? []).filter(row => row.deskProjectId === project.id).sort((a, b) => b.date.localeCompare(a.date))
  const fees = entries.reduce((sum, row) => sum + Math.max(0, -row.cents), 0)
  const payouts = entries.reduce((sum, row) => sum + Math.max(0, row.cents), 0)
  const today = todayInSaoPaulo()
  const lastDate = today < GOAL_DEADLINE ? today : GOAL_DEADLINE
  const [editor, setEditor] = useState<{ base: Desk; draft: Desk } | null>(null)
  const [entry, setEntry] = useState<EntryForm | null>(null)
  const [uncertain, setUncertain] = useState<EntryCommand | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const pending = useRef(false)
  const conflict = editor && !sameDesk(editor.base, current)
  const located = uncertain && entries.some(item => item.id === uncertain.id)

  function resetFeedback() { setError(''); setNotice('') }
  function clearEntry() { setEntry(null); setUncertain(null) }
  function editDesk() { resetFeedback(); setEditor({ base: { ...current }, draft: { ...current } }) }
  function openEntry() {
    resetFeedback()
    setEntry({ id: crypto.randomUUID(), kind: 'fee', amount: '', date: lastDate, description: '' })
  }
  function reconcile(keepLocal: boolean) {
    if (!editor) return
    const { base, draft } = editor
    setEditor({ base: { ...current }, draft: keepLocal ? {
      stage: draft.stage === base.stage ? current.stage : draft.stage,
      rules: draft.rules === base.rules ? current.rules : draft.rules,
      nextReview: draft.nextReview === base.nextReview ? current.nextReview : draft.nextReview,
    } : { ...current } })
    resetFeedback()
  }
  async function save(command: EntryCommand | DeskCommand) {
    if (pending.current) return
    pending.current = true; setBusy(true); resetFeedback()
    try {
      const updated = await centralRequest(command)
      onSaved(updated)
      if (command.action === 'saveDesk') { setEditor(null); setNotice('Ficha da mesa atualizada.') }
      else { clearEntry(); setNotice('Movimento registrado na mesa e na Meta W.') }
    } catch (problem) {
      const status = problem instanceof DeskSaveError ? problem.status : 0
      if (command.action === 'tradeEntry' && (!status || status >= 500)) {
        setUncertain(command)
        setError('O portal ainda não confirmou o lançamento. Tente confirmar o mesmo registro.')
      } else {
        setError(problem instanceof DeskSaveError ? problem.message : 'Falha de conexão. Sua edição continua aberta.')
      }
      if (status === 409 || command.action === 'saveDesk' || uncertain || !status || status >= 500) {
        try {
          const fresh = await centralRequest()
          onSaved(fresh)
          if (command.action === 'saveDesk' && sameDesk(fresh.tradeDesks?.[project.id] ?? initial, command.changes)) {
            setEditor(null); setError(''); setNotice('Ficha da mesa atualizada.')
          }
          if (command.action === 'tradeEntry' && status >= 400 && status < 500 && !fresh.tradeEntries.some(item => item.id === command.id)) {
            setUncertain(null)
          }
        } catch { /* O próximo refresh também reconcilia a resposta. */ }
      }
    } finally { pending.current = false; setBusy(false) }
  }
  function submitEntry(event: FormEvent) {
    event.preventDefault()
    if (!entry || pending.current) return
    if (uncertain) { void save(uncertain); return }
    const amountCents = amountInCents(entry.amount)
    if (!Number.isSafeInteger(amountCents) || amountCents <= 0 || amountCents > 1e11) {
      setError('Informe o valor positivo em reais. Use vírgula para os centavos.'); return
    }
    if (entry.date < GOAL_START || entry.date > lastDate || !entry.description.trim()) {
      setError('Confira a descrição e a data efetiva do pagamento ou recebimento.'); return
    }
    void save({ action: 'tradeEntry', projectId: project.id, id: entry.id, kind: entry.kind, amountCents,
      date: entry.date, description: entry.description.trim() })
  }

  return <section className={`${s.shell} ${s.stack}`} aria-label={`Operação da mesa ${project.name}`}>
    <div className={s.sectionHead}><div><h2>Operação da mesa</h2><p className={s.sub}>{project.name}</p></div>
      <span className={s.pill}>{stages[current.stage]}</span></div>
    <div className={d.facts}><div><h3>Regras e limites documentados</h3>
      <p className={s.noteText}>{current.rules || 'Nenhum regulamento registrado.'}</p></div>
      <div><h3><CalendarDays size={15} aria-hidden /> Próxima revisão</h3>
        <p>{current.nextReview ? dateLabel(current.nextReview) : 'Sem data marcada'}</p></div></div>
    {!editor && <button type="button" className={s.secondary} disabled={busy || Boolean(entry)} onClick={editDesk}><Pencil size={14} aria-hidden /> Editar regras e etapa</button>}
    {editor && <form className={s.form} onSubmit={event => { event.preventDefault()
      if (!conflict) void save({ action: 'saveDesk', projectId: project.id, previous: editor.base, changes: { ...editor.draft, rules: editor.draft.rules.trim() } }) }}>
      <fieldset disabled={busy}><div className={s.pair}>
        <label>Etapa da conta<select value={editor.draft.stage} onChange={e => setEditor({ ...editor, draft: { ...editor.draft, stage: e.target.value as Desk['stage'] } })}>
          {Object.entries(stages).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>Próxima revisão (opcional)<input type="date" value={editor.draft.nextReview}
          onChange={e => setEditor({ ...editor, draft: { ...editor.draft, nextReview: e.target.value } })} /></label></div>
        <label>Regulamento, limites e fonte<textarea rows={4} maxLength={1500} value={editor.draft.rules} placeholder="Registre os limites de perda e as condições de repasse confirmados pela mesa."
          onChange={e => setEditor({ ...editor, draft: { ...editor.draft, rules: e.target.value } })} /></label>
        {conflict && <div className={d.conflict} role="alert"><p>A ficha acima foi atualizada em outra aba. Compare a versão salva com sua edição.</p>
          <div className={s.actions}><button type="button" className={s.secondary} onClick={() => reconcile(true)}>Manter meus campos alterados</button>
            <button type="button" className={s.secondary} onClick={() => reconcile(false)}>Carregar versão salva</button></div></div>}
        <div className={s.actions}><button type="button" className={s.plainBtn} onClick={() => { setEditor(null); resetFeedback() }}>Cancelar</button>
          <button type="submit" className={s.primary} disabled={Boolean(conflict)}>Salvar ficha da mesa</button></div>
      </fieldset></form>}
    <div className={s.sectionHead}><div><h3>Movimentos da mesa na Meta W</h3><p className={s.sub}>Taxas efetivamente pagas e repasses líquidos já recebidos.</p></div>
      {!entry && <button type="button" className={s.secondary} disabled={busy || Boolean(editor) || today < GOAL_START}
        onClick={openEntry}><Plus size={15} aria-hidden /> Registrar movimento</button>}</div>
    <dl className={d.totals}><div><dt>Taxas pagas</dt><dd>{money(fees)}</dd></div>
      <div><dt>Repasses recebidos</dt><dd>{money(payouts)}</dd></div><div><dt>Saldo líquido da mesa</dt><dd>{money(payouts - fees)}</dd></div></dl>
    {entry && !located && <form className={s.form} onSubmit={submitEntry}>
      <fieldset disabled={busy || Boolean(uncertain)}><div className={s.pair}><label>Tipo de movimento<select value={entry.kind}
        onChange={e => setEntry({ ...entry, kind: e.target.value as EntryForm['kind'] })}><option value="fee">Taxa paga</option><option value="payout">Repasse recebido</option></select></label>
        <label>{entry.kind === 'fee' ? 'Valor pago (R$)' : 'Valor líquido recebido (R$)'}<input type="text" inputMode="decimal" required maxLength={22}
          placeholder="0,00" value={entry.amount} onChange={e => setEntry({ ...entry, amount: e.target.value })} /></label></div>
        <div className={s.pair}><label>Data do movimento<input type="date" required min={GOAL_START} max={lastDate} value={entry.date} onChange={e => setEntry({ ...entry, date: e.target.value })} /></label>
          <label>Descrição<input type="text" required maxLength={120} value={entry.description} onChange={e => setEntry({ ...entry, description: e.target.value })} /></label></div>
      </fieldset><div className={d.submit}>{!uncertain && <button type="button" className={s.plainBtn} disabled={busy} onClick={() => { clearEntry(); resetFeedback() }}>Cancelar</button>}
        <button type="submit" className={s.primary} disabled={busy}>{busy ? 'Salvando…' : uncertain ? 'Confirmar o mesmo lançamento' : 'Registrar na Meta W'}</button></div></form>}
    {located && <div className={s.actions}><p className={s.message} role="status">O histórico confirmou este lançamento.</p>
      <button type="button" className={s.secondary} onClick={() => { clearEntry(); resetFeedback() }}>Concluir</button></div>}
    {error && !located && <p className={s.error} role="alert">{error}</p>}
    {notice && <p className={s.message} role="status">{notice}</p>}
    {entries.length ? <ul className={d.history} aria-label="Histórico da mesa">{entries.map(item => <li className={s.record} key={item.id}>
      <div className={s.recordInfo}><p>{item.label}</p><small>{dateLabel(item.date)} · {item.cents < 0 ? 'Taxa paga' : 'Repasse recebido'}</small></div>
      <strong>{item.cents > 0 ? '+' : ''}{money(item.cents)}</strong></li>)}</ul> :
      <p className={s.muted}>Nenhuma taxa ou repasse registrado para esta mesa.</p>}
  </section>
}
