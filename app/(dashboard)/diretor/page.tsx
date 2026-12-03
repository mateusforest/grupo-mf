import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getAuthenticatedUser } from '@/lib/auth/session'
import { canUseCommercialCenter, canUseTeamApi } from '@/lib/company/owner'
import { directorBoard, directorSettings } from '@/lib/company/director'
import { DirectorControls } from '@/components/company/director-controls'
import { TeamPanel } from '@/components/central/team-panel'

export const dynamic = 'force-dynamic'
export const metadata = { title:'Dot · Diretor IA | Grupo MF', robots:{index:false,follow:false} }
const money = (cents:number) => (cents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const when = (iso:string) => new Date(iso).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})

export default async function DirectorPage({ searchParams }: { searchParams: Promise<{ projeto?: string; entrada?: string }> }) {
  const user = await getAuthenticatedUser()
  if (!user || !canUseCommercialCenter(user.id)) notFound()
  const [board,settings] = await Promise.all([directorBoard(user.id),directorSettings(user.id)])
  const { projeto, entrada } = await searchParams
  const loginIssue = entrada === 'equipe' ? 'O acesso à equipe por API está indisponível para esta conta.' :
    entrada === 'cofre' ? 'A rodada aguarda as duas credenciais da equipe. Confira Claude e Codex no cofre e entre novamente para o Dot retomar.' :
    entrada === 'ficha' ? 'A ficha do EME Select está indisponível na Central.' :
    entrada === 'indisponivel' ? 'O Dot não conseguiu confirmar o agendamento da rodada. Confira o histórico da equipe.' : null
  const selected = board.rows.find(row => row.inPortfolio && row.slug === (projeto || 'eme-select')) ??
    board.rows.find(row => row.inPortfolio && row.slug === 'eme-select') ?? board.rows.find(row => row.inPortfolio)
  const canOperate = canUseTeamApi(user.id)
  const briefing = selected && [
    'Prepare uma entrega comercial para avançar a entrada da M3 até 25/12/2026.',
    'Ação da ficha: ' + (selected.savedAction || selected.next),
    'Última verificação: ' + selected.label + (selected.checked ? ' em '+when(selected.checked) : '') + '. ' + selected.evidence.slice(0,350),
    selected.slug === 'eme-select' ? 'Use o catálogo https://www.emeselect.com/ como material de demonstração. Identifique separadamente qualquer estudo de caso que ainda precise de verificação. Redija uma mensagem curta para uma imobiliária, com convite para demonstração e uma pergunta para qualificar o comprador.' :
      'Prepare a oferta e um roteiro curto para validar a demanda com o público da ficha.',
    'Indique a próxima ação e o critério de sucesso. Deixe o texto pronto para aprovação.',
  ].join('\n')
  return <div className="mf-workspace">
    <header><h1 className="mf-workspace-title">Dot · Diretor IA</h1><p className="text-muted-foreground">Operação dos projetos prioritários do Grupo MF</p></header>
    {loginIssue && <p role="alert" className="rounded-md border p-3">{loginIssue}</p>}
    <section className="portal-goal"><h2 className="text-lg font-semibold">Entrada da BMW M3 CS · 25/12/2026</h2>
      <p className="portal-goal-amount"><strong>{money(board.goal.balanceCents)}</strong> de {money(board.goal.targetCents)}</p>
      <p>Faltam {money(board.goal.gapCents)}</p>
      <progress aria-label="Entrada reservada" className="my-3 block h-2 w-full" value={board.goal.progress} max={100}/>
      <Link href="/meta-w" className="text-sm underline">Conferir saldo e oportunidades</Link></section>
    {selected && briefing && canOperate && <section id="operacao" className="space-y-3 rounded-xl border bg-card p-5">
      <nav aria-label="Projeto da operação" className="flex flex-wrap gap-2">{board.rows.filter(row => row.inPortfolio).map(row =>
        <Link key={row.slug} aria-current={selected.slug === row.slug ? 'page' : undefined} className={selected.slug === row.slug ? 'rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground' : 'rounded-md border px-3 py-2 text-sm'}
          href={'/diretor?projeto='+row.slug+'#operacao'}>{row.name}</Link>)}</nav>
      <TeamPanel key={selected.slug} project={{id:selected.slug,name:selected.name,kind:selected.slug==='central-de-trading'?'trading':undefined}} directorBrief={briefing}/>
    </section>}
    <section className="space-y-3 rounded-xl border bg-card p-5"><h2 className="text-lg font-semibold">Rotina do diretor</h2>
      <p className="text-sm">Conexões públicas verificadas de hora em hora. Parecer diário por IA {settings.enabled?'ativado':'desativado'}.</p>
      <p className="text-sm text-muted-foreground">Ao gerar ou ativar o parecer, a OpenAI recebe a meta, as fichas e os indicadores dos projetos pelo cofre da sua conta. Até uma chamada por dia, com consumo de créditos.</p>
      <DirectorControls enabled={settings.enabled} canRun={canUseTeamApi(user.id)} />
      {settings.runs.length ? <div className="space-y-2">{settings.runs.map((r,i)=><details key={r.date} open={i===0} className="rounded-md border p-3">
        <summary className="cursor-pointer font-medium">{r.date.split('-').reverse().join('/')} · {r.status==='completed'?'Parecer disponível':r.status==='failed'?'Falha na análise':Date.now()-Date.parse(r.started)>120000?'Execução sem resultado confirmado':'Em análise'}</summary>
        {r.text && <p className="mt-3 whitespace-pre-wrap text-sm">{r.text}</p>}</details>)}</div>:<p className="text-sm text-muted-foreground">Ainda não há parecer registrado nesta conta.</p>}
    </section>
    <section><h2 className="mb-3 text-xl font-semibold">Próximos passos por projeto</h2><div className="grid gap-3 lg:grid-cols-2">
      {board.rows.map(row=><article key={row.slug} className="space-y-3 rounded-xl border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-lg font-semibold">{row.name}</h3><span className="rounded-md bg-muted px-2 py-1 text-xs">{row.label}</span></div>
        <p className="text-sm">{row.evidence} {row.checked && <small className="text-muted-foreground">{when(row.checked)}</small>}</p>
        <div><h4 className="text-xs font-semibold text-muted-foreground">Próximo passo comercial</h4><p>{row.next}</p></div>
        {row.savedAction && row.savedAction!==row.next && <details className="text-sm"><summary>Ação registrada na ficha</summary><p>{row.savedAction}</p></details>}
        <p className="text-sm text-muted-foreground">{row.contacts} contatos em aberto · {row.due} retornos até hoje</p>
        <div className="flex flex-wrap gap-4 text-sm underline">
          {row.inPortfolio && <Link href={'/central?projeto='+row.slug}>Abrir ficha</Link>}
          {row.inPortfolio && <Link href={'/clientes?projeto='+row.slug+'#prospeccao'}>Trabalhar contatos</Link>}
          {row.slug==='ventra-mini' && <a href="/api/diretor/material" target="_blank" rel="noreferrer">Abrir simulação de fluxo</a>}
          {row.slug==='editormf' && <Link href="/editor-mf">Abrir editor</Link>}
          {row.slug==='central-de-trading' && <Link href="/central-trading#mesa">Abrir mesa</Link>}
        </div></article>)}</div></section>
  </div>
}
