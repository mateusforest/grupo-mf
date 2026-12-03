import 'server-only'

import { ArrowUpRight } from 'lucide-react'
import { FRONTS, FRONTS_CHECKED_AT, frontTotals, type FrontState } from '@/lib/meta-w-fronts'
import s from './panel.module.css'

const stateLabel: Record<FrontState, string> = {
  live: 'No ar',
  local: 'Só nesta máquina',
  study: 'Em estudo',
  missing: 'Não localizado',
}

const checkedAt = FRONTS_CHECKED_AT.split('-').reverse().join('/')

export function FrontsBoard() {
  const totals = frontTotals(FRONTS)

  return (
    <section id="frentes" className={`${s.card} ${s.fronts}`} aria-labelledby="w-fronts">
      <h2 id="w-fronts">Frentes da operação</h2>
      <p className={s.subtitle}>O que falta em cada frente para vender ou publicar, e de quem é o próximo passo. Conferido em {checkedAt}.</p>
      <dl className={s.operationNumbers}>
        <div><dt>Frentes</dt><dd>{totals.total}</dd></div>
        <div><dt>No ar</dt><dd>{totals.live}</dd></div>
        <div><dt>Dependem de você</dt><dd>{totals.waitingOnOwner}</dd></div>
        <div><dt>Prontas para executar</dt><dd>{totals.readyToRun}</dd></div>
      </dl>
      <ul className={s.records}>
        {FRONTS.map(front => (
          <li key={front.id} className={s.record}>
            <div className={s.recordInfo}>
              <div className={s.tags}>
                <span className={front.state === 'live' ? s.agreedTag : front.state === 'missing' ? s.late : s.tag}>{stateLabel[front.state]}</span>
                <span className={s.tag}>{front.waitsOnOwner ? 'Depende de você' : 'Pronta para executar'}</span>
              </div>
              <h3>{front.url
                ? <a className={s.frontLink} href={front.url} target="_blank" rel="noreferrer">{front.name} <ArrowUpRight size={13} aria-hidden /><span className={s.srOnly}> (abre em nova aba)</span></a>
                : front.name}</h3>
              <details className={s.frontDetails}><summary>Ver situação</summary><p>{front.missing}</p></details>
              <p className={s.frontNext}><b>Próximo passo.</b> {front.next}</p>
            </div>
            <div className={s.recordSide}>
              {front.readiness === null
                ? <span className={s.frontReady}>Sem estimativa</span>
                : <><b>{front.readiness}%</b><span className={s.frontReady}>pronta</span></>}
            </div>
          </li>
        ))}
      </ul>
      <p className={s.note}>O percentual é uma estimativa da conferência, para ordenar o trabalho. Uma frente só conta como concluída quando vende ou publica de verdade.</p>
    </section>
  )
}
