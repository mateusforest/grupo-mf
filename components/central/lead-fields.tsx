import type { CentralLead } from '@/lib/central/types'
import s from './central.module.css'

type Stage = CentralLead['stage']
export const stageLabel: Record<Stage, string> = {
  draft: 'Rascunho',
  contact: 'A qualificar',
  inbound: 'Interesse recebido',
  proposal: 'Proposta',
  agreed: 'Combinado',
  closed: 'Encerrado',
}

export function LeadFields({previous, today}: {previous?: CentralLead; today: string}) {
  return <>
    <label>Contato ou decisor<input autoFocus required maxLength={120} name="contact" defaultValue={previous?.contact} placeholder="Nome e empresa" /></label>
    <div className={s.pair}>
      <label>Etapa<select name="stage" aria-label="Etapa" disabled={!!previous && previous.goalStatus !== 'none'} defaultValue={previous?.stage ?? 'contact'}>
        {(Object.keys(stageLabel) as Stage[]).map(stage => <option key={stage} value={stage}>{stageLabel[stage]}</option>)}
      </select></label>
      <label>Próximo contato<input required name="nextContact" type="date" defaultValue={previous?.nextContact ?? today} /></label>
    </div>
    <label>Próxima ação<input required name="nextAction" maxLength={200} defaultValue={previous?.nextAction} placeholder="O que precisa acontecer na próxima conversa?" /></label>
    <label>Notas (opcional)<textarea name="notes" maxLength={500} defaultValue={previous?.notes} /></label>
    {previous && previous.goalStatus !== 'none' && <p className={s.muted}>Você acompanha a etapa financeira deste contato na <a className={s.metaLink} href="/meta-w">Meta W</a>.</p>}
  </>
}
