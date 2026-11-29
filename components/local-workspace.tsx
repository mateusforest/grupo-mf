import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { TradingBacktests } from '@/components/trading-backtests'
import { MediaEditor } from '@/components/media-editor'
import { getAuthenticatedUser } from '@/lib/auth/session'
import { canUseCommercialCenter } from '@/lib/company/owner'
import { getProjectIntegrations } from '@/lib/mf-control/integrations'
import { METRIC_LABELS } from '@/lib/mf-control/integrations-config'

const tradingGroups = [
  { title: 'Mesas e acompanhamento', links: [
    ['Resultados', '/'], ['Lançamentos e radar', '/lancamentos'], ['Robôs e perpétuos', '/robos'],
    ['Mesa Sol', '/mesa-sol'], ['Placar e validação Monte Carlo', '/painel'], ['Conta real', '/conta-real'], ['Caixa', '/caixa'],
  ] },
  { title: 'Pesquisa e ferramentas', links: [
    ['Controlador, replay e backtest', '/controlador'], ['Gráficos e comparação', '/visualizador'],
    ['Sessões e logs', '/sessoes'], ['TradingAgents e análises', '/agentes'], ['Sistema, ambientes e skills', '/sistema'],
  ] },
]
const editorGroups = [
  { title: 'Produção de vídeo e imagem', links: [
    ['Início', '/#/inicio'], ['Projetos e modelos', '/#/projetos'], ['Mesa de edição', '/#/edicao'],
    ['Ferramentas de mídia', '/#/ferramentas'], ['Motion', '/#/motion'], ['Agentes de edição', '/#/agentes'],
    ['Fila de exportações', '/#/fila'], ['Sistema', '/#/sistema'], ['API e webhooks', '/#/api'],
  ] },
  { title: 'Marketing e captação', links: [
    ['Criação e carrosséis', '/#/marketing/criacao'], ['Aprovação', '/#/marketing/aprovacao'], ['Calendário de postagens', '/#/marketing/calendario'],
    ['Caixa de entrada', '/#/marketing/entrada'], ['Prospecção e leads', '/#/marketing/prospeccao'], ['Publicados', '/#/marketing/publicados'],
    ['Marcas', '/#/marketing/marcas'], ['Conexões e Instagram', '/#/marketing/conexoes'],
  ] },
]
const research = [
  ['Jakeschincariol/day-trader-skill', 'Scanner e replay · plugin local. Scanner testado com a amostra do projeto.'],
  ['Jakeschincariol/trader-skill', 'Pesquisa de carteira · plugin local.'],
  ['zubair-trabzada/ai-trading-claude', 'Ferramentas de análise já presentes na estação.'],
  ['TauricResearch/TradingAgents', 'Equipe de análise disponível em Agentes IA.'],
  ['pydantic/pydantic-ai', 'Orquestração · biblioteca instalada no ambiente mf-research.'],
  ['pmxt-dev/pmxt', 'Mercados de previsão · SDK instalado no ambiente mf-research.'],
  ['tradesdontlie/tradingview-mcp', 'Ponte para TradingView Desktop · dependências instaladas. Conexão com o Desktop pendente.'],
  ['SII-WANGZJ/Polymarket_data', 'Catálogo local de dados históricos. A base externa exige download separado.'],
  ['evan-kolberg/prediction-market-backtesting', 'Código local de backtesting para mercados de previsão.'],
  ['yangyuan-zhen/PolyWeather', 'Referência local de análise meteorológica.'],
  ['ent0n29/polybot', 'Código local para estudo de atividade em mercados de previsão.'],
  ['lihanyu81/polymarket_lp_tool', 'Código local · ordens limite e liquidez.'],
  ['alsk1992/CloddsBot', 'Código local · estratégias e automação.'],
  ['tarpboi/Prediction-Markets-Trading-Bot-Toolkits', 'Código local · ferramentas de execução.'],
]

export async function LocalWorkspace({ app }: { app: 'editormf' | 'central-de-trading' }) {
  const user = await getAuthenticatedUser()
  if (!canUseCommercialCenter(user?.id)) notFound()
  const [project] = await getProjectIntegrations([app])
  const trading = app === 'central-de-trading'
  const base = trading ? 'http://127.0.0.1:8765' : 'http://127.0.0.1:4747'
  const health = project?.health
  const report = project?.report
  const stale = health && Date.now() - Date.parse(health.checked_at) > 900_000
  const label = !health ? 'Aguardando coleta' : stale ? 'Coleta atrasada' : health.status === 'online' ? 'API local online' : 'API local indisponível'
  const date = (v: string) => new Date(v).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })
  const path = trading ? '/central-trading' : '/editor-mf'
  return <div className="mx-auto max-w-6xl space-y-6">
    <header className="flex flex-wrap items-center justify-between gap-4"><div>
      <h1 className="text-3xl font-semibold">{trading ? 'Central Trading' : 'Editor MF'}</h1>
      <p className="mt-1 text-muted-foreground">{trading ? 'Mesas, simulações e pesquisa de estratégias.' : 'Edição de vídeo e foto, produção de conteúdo e captação.'}</p></div>
      <a className="rounded-lg border px-4 py-2 font-medium" href={base} target="_blank" rel="noreferrer">Abrir {trading ? 'mesa local' : 'editor local'} ↗</a>
    </header>
    {trading ? <TradingBacktests /> : <MediaEditor />}
    <section className="rounded-xl border bg-card p-5"><div className="flex flex-wrap justify-between gap-2">
      <h2 className="text-lg font-semibold">{label}</h2><a href={path} className="underline">Atualizar indicadores</a></div>
      {health && <p className="text-sm text-muted-foreground">Última verificação em {date(health.checked_at)} · Brasília</p>}
      {report && <><dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">{Object.entries(report.metrics).map(([key, value]) =>
        <div key={key} className="rounded-lg bg-muted/50 p-3"><dt className="text-sm text-muted-foreground">{METRIC_LABELS[key] ?? key}</dt><dd className="text-2xl font-semibold">{value.toLocaleString('pt-BR')}</dd></div>)}</dl>
        <p className="mt-3 text-xs text-muted-foreground">Indicadores coletados em {date(report.capturedAt)} · Brasília</p></>}
    </section>
    <p className="text-sm text-muted-foreground">Os indicadores podem ser consultados em outros dispositivos. Os atalhos de ferramentas abrem o aplicativo no computador da estação.</p>
    <div className="grid gap-4 lg:grid-cols-2">{(trading ? tradingGroups : editorGroups).map(group =>
      <section key={group.title} className="rounded-xl border bg-card p-5"><h2 className="mb-3 text-lg font-semibold">{group.title}</h2>
        <ul className="divide-y">{group.links.map(([name, href]) => <li key={href}><a className="flex items-center justify-between gap-2 py-2 hover:underline" href={base + href} target="_blank" rel="noreferrer">{name}<ArrowUpRight size={16} aria-hidden /></a></li>)}</ul></section>)}</div>
    {trading && <section className="rounded-xl border bg-card p-5"><h2 className="text-lg font-semibold">Biblioteca de pesquisa</h2>
      <p className="my-2 text-sm text-muted-foreground">Os dois plugins de pesquisa abrem pelo atalho “Pesquisa de Trading MF” na estação.</p>
      <ul className="grid gap-3 sm:grid-cols-2">{research.map(([repo, note]) => <li key={repo} className="rounded-lg bg-muted/50 p-3">
        <a href={'https://github.com/' + repo} target="_blank" rel="noreferrer" className="break-words font-medium underline">{repo.split('/')[1]}</a><p className="text-sm text-muted-foreground">{note}</p></li>)}</ul>
      <p className="mt-4 text-sm text-muted-foreground">AI Market Scanner aparece na referência sem autor de repositório. O scanner identificado no vídeo é o day-trader-skill.</p>
    </section>}
    <Link className="underline" href={'/central?projeto=' + app}>Abrir ficha comercial</Link>
  </div>
}
