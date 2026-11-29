'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

type Snapshot = { symbol: string; interval: string; observedAt: string; delayed: boolean; image?: string }
const intervals: Record<string, string> = { '1D': 'Diário', '1W': 'Semanal', '5': '5 min', '15': '15 min', '60': '60 min' }

export function TradingViewDesktop() {
  const [chart, setChart] = useState<Snapshot | null>(null)
  const [interval, setIntervalValue] = useState('1D')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [latency, setLatency] = useState(0)
  const active = useRef<AbortController | null>(null)
  const refresh = useCallback(async (requested?: string) => {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    setPending(true)
    try {
      const response = await fetch('/api/trading/desk/data/tradingview/chart', {
        method: requested ? 'POST' : 'GET',
        body: requested ? JSON.stringify({ symbol: 'BMFBOVESPA:WIN1!', interval: requested }) : undefined,
        headers: requested ? { 'Content-Type': 'application/json' } : undefined,
        signal: controller.signal, cache: 'no-store',
      })
      if (response.status === 403) throw new Error('Entre novamente no portal para consultar a estação.')
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'A estação não respondeu.')
      if (controller.signal.aborted) return
      setChart(data)
      setLatency(Number(response.headers.get('X-MF-Roundtrip')))
      setError('')
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Falha de conexão.')
    } finally {
      if (active.current === controller) { active.current = null; setPending(false) }
    }
  }, [])
  useEffect(() => {
    void refresh()
    const timer = window.setInterval(() => { if (!document.hidden) void refresh() }, 8000)
    return () => { clearInterval(timer); active.current?.abort(); active.current = null }
  }, [refresh])
  return <div className="space-y-3 rounded-lg border p-3">
    <form className="flex flex-wrap items-end gap-3" onSubmit={event => { event.preventDefault(); void refresh(interval) }}>
      <label className="grid gap-1 text-sm">Ativo<select className="rounded-md border bg-background px-3 py-2"><option>WIN · Mini-índice contínuo</option></select></label>
      <label className="grid gap-1 text-sm">Intervalo<select className="rounded-md border bg-background px-3 py-2" value={interval} onChange={e => setIntervalValue(e.target.value)}>
        {['1D','1W','5','15','60'].map(value => <option key={value} value={value}>{intervals[value]}</option>)}</select></label>
      <button disabled={pending} className="rounded-md bg-primary px-4 py-2 text-primary-foreground disabled:opacity-60">Aplicar no Desktop</button>
    </form>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <p role="status" className="text-sm">{chart ? chart.symbol + ' · ' + (intervals[chart.interval] ?? chart.interval) +
      (chart.delayed ? ' · Cotação atrasada' : '') + ' · Resposta às ' + new Date(chart.observedAt).toLocaleTimeString('pt-BR', {timeZone:'America/Sao_Paulo'}) + ' · ' + latency + ' ms' :
      pending ? 'Consultando o TradingView Desktop…' : 'Aguardando o gráfico.'}</p>
    {chart?.image ? <img src={chart.image} alt={'Gráfico do WIN no TradingView Desktop · ' + (intervals[chart.interval] ?? chart.interval)} className="mx-auto max-h-[72vh] max-w-full rounded border object-contain" /> :
      chart && <p className="text-sm text-muted-foreground">Aplique o WIN para exibir o gráfico.</p>}
    <p className="text-xs text-muted-foreground">O portal consulta o gráfico da estação a cada 8 segundos enquanto esta aba está visível.</p>
  </div>
}
