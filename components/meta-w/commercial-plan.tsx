import s from './panel.module.css'
import Link from 'next/link'

export function CommercialPlan() {
  return (
    <div className={s.commercialPlan}>
      <h3>Primeiras duas horas</h3>
      <Link className={s.planLink} href="/central">Abrir projetos e contatos na central comercial</Link>
      <ol className={s.plan}>
        <li><b>30 min para conferir valores a receber.</b> Revise contratos e conversas. Para cada pagamento até o Natal, anote a parcela que fica com você após custos, impostos e repasses.</li>
        <li><b>60 min para falar com até três decisores.</b> Escolha contatos que já demonstraram interesse. Para uma incorporadora, mostre um tour da EME Spatial. Para uma agência, demonstre a cotação do TravelPro. Para uma campanha de dezembro, use a peça de vídeo pronta.</li>
        <li><b>30 min para enviar uma proposta.</b> Combine uma entrega pequena, o valor do sinal, a data do pagamento e quando o cliente vai decidir. Registre o próximo passo no painel.</li>
      </ol>
      <details className={s.schedule}>
        <summary>Plano até o Natal</summary>
        <dl>
          <dt>29/11 a 04/12</dt><dd>Qualifique os recebíveis e teste uma oferta com contatos da carteira. Ao fim de cada dia, confira quantas conversas chegaram a uma proposta com data.</dd>
          <dt>05 a 18/12</dt><dd>Concentre as horas na oferta que gerou aceites. Reserve tempo para entregar o combinado e receber o sinal ou a parcela devida.</dd>
          <dt>19 a 25/12</dt><dd>Conclua entregas pendentes e confirme pagamentos antes do feriado. Dê baixa no valor líquido após conferir o extrato.</dd>
        </dl>
      </details>
    </div>
  )
}
