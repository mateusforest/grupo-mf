'use client'

import { useEffect, useRef, useState } from 'react'
import type { BacktestRun } from '@/lib/trading/types'

const api = '/api/trading/backtests'
const inputStyle = 'rounded-lg border bg-background px-3 py-2'
const labels = { backtest_pending: 'Na fila da estação', backtest_running: 'Em execução', backtest_done: 'Concluído', backtest_failed: 'Falhou' }
const amount = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })
const date = (stamp: string) => stamp.slice(0, 10).split('-').reverse().join('/')
const active = (run?: BacktestRun) => run?.status === 'backtest_pending' || run?.status === 'backtest_running'
const sourceName = (run: BacktestRun) => run.payload.source === 'mt5' ? 'WIN contínuo · MetaTrader 5' : 'Ibovespa · Yahoo Finance'

export function TradingBacktests() {
  const [runs, setRuns] = useState<BacktestRun[] | null>(null)
  const [selected, setSelected] = useState('')
  const [source, setSource] = useState('mt5')
  const [interval, setIntervalValue] = useState('M15')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const retry = useRef<{ args: string; id: string } | null>(null)
  const busy = runs?.some(active) ?? false
  useEffect(() => {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    async function load() {
      try {
        const res = await fetch(api, { cache: 'no-store', signal: controller.signal })
        if (!res.ok) throw new Error()
        setRuns(await res.json())
      } catch {
        if (!controller.signal.aborted) setError('Falha ao consultar o histórico. Atualize para tentar novamente.')
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(load, busy ? 3500 : 30000)
      }
    }
    void load()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [refresh, busy])

  async function submit() {
    setSending(true)
    setError('')
    const args = source + interval
    if (retry.current?.args !== args) retry.current = { args, id: crypto.randomUUID() }
    const id = retry.current.id
    try {
      const res = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, source, interval }) })
      if (!res.ok) throw new Error()
      setRuns(prev => [{ id, status: 'backtest_pending', received_at: new Date().toISOString(), payload: { source: source as 'mt5' | 'yf', interval } }, ...(prev ?? []).filter(r => r.id !== id)])
      retry.current = null
      setSelected(id)
      setRefresh(n => n + 1)
    } catch { setError('Falha ao confirmar a solicitação. Tente novamente com os mesmos parâmetros.') }
    finally { setSending(false) }
  }

  const current = runs?.find(r => r.id === selected) ?? runs?.[0]
  const result = current?.payload.result
  return <section id="backtests" className="space-y-4 rounded-xl border bg-card p-5">
    <h2 className="text-xl font-semibold">Backtest de estratégias</h2>
    <p className="text-sm text-muted-foreground">Escolha os candles para comparar as estratégias da mesa. A estação executa a simulação e salva o resultado aqui.</p>
    <form className="flex flex-wrap items-end gap-3" onSubmit={e => { e.preventDefault(); void submit() }}>
      <label className="grid gap-1 text-sm">Fonte dos candles<select className={inputStyle} value={source} onChange={e => setSource(e.target.value)}><option value="mt5">WIN contínuo · MetaTrader 5</option><option value="yf">Ibovespa · Yahoo Finance (aproximação do WIN)</option></select></label>
      <label className="grid gap-1 text-sm">Intervalo<select className={inputStyle} value={interval} onChange={e => setIntervalValue(e.target.value)}><option value="M5">5 minutos</option><option value="M15">15 minutos</option><option value="H1">1 hora</option></select></label>
      <button disabled={sending || busy || !runs} className="rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-50">Rodar backtest</button>
    </form>
    {error && <p role="alert">{error} <button className="underline" onClick={() => { setError(''); setRefresh(n => n + 1) }}>Atualizar</button></p>}
    {runs && runs.length > 1 && <label className="grid max-w-md gap-1 text-sm">Histórico<select className={inputStyle} value={current?.id} onChange={e => setSelected(e.target.value)}>{runs.map(r => <option key={r.id} value={r.id}>{new Date(r.received_at).toLocaleString('pt-BR', {timeZone:'America/Sao_Paulo'})} · {r.payload.interval} · {labels[r.status]}</option>)}</select></label>}
    {current && <div className="space-y-3 border-t pt-4"><p role="status"><strong>{labels[current.status]}</strong> · {sourceName(current)} · {current.payload.interval}</p>
      {active(current) && <p className="text-sm">A estação consulta a fila a cada minuto enquanto está ligada. Você pode voltar a este histórico depois.</p>}
      {current.payload.message && <p>{current.payload.message}</p>}
      {result && <><p className="text-sm">De {date(result.start)} a {date(result.end)} · 1 contrato · {result.strategies.filter(s => s.passed).length} de {result.strategies.length} estratégias aprovadas pelo critério da mesa</p>
        <div className="overflow-x-auto"><table className="w-full whitespace-nowrap text-left text-sm"><thead><tr>{['Estratégia','Operações','Líquido','Fator de lucro','Acerto','Drawdown máximo','Aprovada'].map(t => <th className="border-b p-2" key={t}>{t}</th>)}</tr></thead>
        <tbody>{result.strategies.map(s => <tr className="border-b" key={s.name}><th className="p-2">{s.name}</th><td className="p-2">{s.trades}</td><td className="p-2">{s.net === null ? '—' : amount.format(s.net)}</td><td className="p-2">{s.factor === null ? '—' : number.format(s.factor)}</td><td className="p-2">{s.winRate === null ? '—' : number.format(s.winRate * 100) + '%'}</td><td className="p-2">{s.drawdown === null ? '—' : amount.format(s.drawdown)}</td><td className="p-2">{s.passed ? 'Sim' : 'Não'}</td></tr>)}</tbody></table></div>
        <p className="text-xs text-muted-foreground">Custos simulados por contrato: R$ 1 por operação completa e 5 pontos de derrapagem por lado. Sessão {result.session}.</p></>}
    </div>}
    {runs?.length === 0 && <p className="text-sm text-muted-foreground">Seu primeiro teste pelo portal aparecerá aqui.</p>}
  </section>
}
