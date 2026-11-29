'use client'

import { useEffect, useRef, useState } from 'react'
import { TradingViewDesktop } from './tradingview-desktop'

const sections = [
  ['tradingview', 'TradingView Desktop'],
  ['visualizador', 'Replay e estratégias'], ['visualizador?aba=mercado', 'Gráfico do WIN'], ['sessoes', 'Histórico de sessões'],
  ['', 'Resultados'], ['lancamentos', 'Lançamentos'], ['robos', 'Robôs e perpétuos'], ['mesa-sol', 'Mesa Solana'],
  ['painel?consulta', 'Placar e Monte Carlo'], ['agentes', 'Agentes IA'], ['sistema', 'Ferramentas instaladas'],
  ['controlador', 'Configuração'], ['caixa', 'Caixa'], ['conta-real', 'Conta real'],
]

export function TradingDesk({ session, desktop }: { session?: string; desktop?: boolean }) {
  const initial = session && /^\d{8}-\d{6}-[a-f0-9]{4}$/.test(session) ? 'visualizador?sessao=' + session : 'visualizador'
  const [route, setRoute] = useState(desktop ? 'tradingview' : initial)
  const [generation, reload] = useState(0)
  const [feedback, setFeedback] = useState<{ok:boolean; ms:number; time:number; path:string} | null>(null)
  const [now, setNow] = useState(Date.now)
  const frame = useRef<HTMLIFrameElement>(null)
  useEffect(() => {
    function receive(event: MessageEvent) {
      if (event.origin !== location.origin || event.source !== frame.current?.contentWindow || !event.data?.deskResponse) return
      const {ok, ms, path} = event.data
      if (typeof ok === 'boolean' && Number.isFinite(ms) && typeof path === 'string') {
        setFeedback({ok,ms,path,time:Date.now()}); setNow(Date.now())
      }
    }
    window.addEventListener('message', receive)
    const timer = setInterval(() => setNow(Date.now()), 5000)
    return () => { window.removeEventListener('message', receive); clearInterval(timer) }
  }, [])
  const fresh = feedback && now - feedback.time < 20000
  return <section id="mesa" className="space-y-3 rounded-xl border bg-card p-3 sm:p-5">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-xl font-semibold">Mesa de operações</h2>
      <p className="text-sm text-muted-foreground">Consulte a estação, rode simulações e acompanhe as execuções pelo portal.</p></div>
      <label className="grid gap-1 text-sm">Ferramenta<select className="rounded-md border bg-background px-3 py-2" value={route.split('?sessao=')[0]} onChange={e => { setFeedback(null); setRoute(e.target.value) }}>
        {sections.map(([value,label]) => <option key={label} value={value}>{label}</option>)}</select></label></div>
    {route === 'tradingview' ? <TradingViewDesktop /> : <><div className="flex flex-wrap justify-between gap-2 text-sm"><span>{feedback ? (fresh ? (feedback.ok ? 'API conectada' : 'Erro na consulta') : 'Aguardando nova resposta') +
      ' · ' + new Date(feedback.time).toLocaleTimeString('pt-BR', {timeZone:'America/Sao_Paulo'}) + ' · ' + feedback.ms + ' ms' : 'Aguardando resposta da estação'}</span>
      <button className="underline" onClick={() => { setFeedback(null); reload(v => v + 1) }}>Reconectar mesa</button></div>
    <iframe ref={frame} key={generation} title="Terminal da Central Trading" className="h-[80vh] min-h-[580px] w-full rounded-lg border" src={'/api/trading/desk/view' + (route ? '/' + route : '')} /></>}
  </section>
}
