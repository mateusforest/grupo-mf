import s from './panel.module.css'
import Link from 'next/link'
import type { Opportunity } from '@/lib/meta-w'

const cashCutoff = '2026-12-24'
const cashDate = '24/12'
const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const brl = (cents: number) => money.format(cents / 100)

const offers = [
  { name: 'EME Select', id: 'eme-select', buyer: 'Imobiliária com carteira ativa e acesso ao dono ou diretor.',
    offer: 'Implantação de catálogo e captação de leads, com escopo fechado e sinal.',
    next: 'Mostrar o caso publicado e combinar a data de decisão.' },
  { name: 'EME Spatial', id: 'eme-spatial', buyer: 'Incorporadora com empreendimento em lançamento.',
    offer: 'Piloto pago de tour para um empreendimento, com prazo e critérios de aceite.',
    next: 'Pedir a planta e confirmar decisor, prazo e sinal do piloto.' },
  { name: 'Editor MF', id: 'editormf', buyer: 'Imobiliária ou agência com campanha de dezembro.',
    offer: 'Pacote fechado de peças, com amostra, prazo e entrada.',
    next: 'Escolher uma campanha ativa e cotar a primeira entrega.' },
  { name: 'Atenda', id: 'atenda', buyer: 'Empresa que já recebe contatos pelo WhatsApp.',
    offer: 'Piloto de atendimento para um fluxo, com implantação paga.',
    next: 'Demonstrar o fluxo e confirmar quem aprova a implantação.' },
]

export function CommercialPlan({ today, gap, opportunities }: {
  today: string
  gap: number
  opportunities: Opportunity[]
}) {
  const agreed = opportunities.filter(item => item.stage === 'agreed' && item.date >= today && item.date <= cashCutoff)
    .reduce((total, item) => total + item.cents, 0)
  const uncovered = Math.max(0, gap - agreed)
  const days = Math.max(0, 1 + (Date.parse(cashCutoff) - Date.parse(today)) / 86_400_000)

  return (
    <div id="operacao-m3" className={s.commercialPlan}>
      <h3>Operação M3 até 25/12</h3>
      <p className={s.subtitle}>Trabalhe com {cashDate} como data-limite para o dinheiro cair. No dia 25, confira o saldo disponível.</p>
      <dl className={s.operationNumbers}>
        <div><dt>Falta no caixa</dt><dd>{brl(gap)}</dd></div>
        <div><dt>Combinado até {cashDate}</dt><dd>{brl(agreed)}</dd></div>
        <div><dt>Falta negociar</dt><dd>{brl(uncovered)}</dd></div>
        {days > 0 && <div><dt>Caixa por dia até {cashDate}</dt><dd>{brl(gap / days)}</dd></div>}
      </dl>
      <h3>Primeiro bloco · 90 minutos</h3>
      <ol className={s.plan}>
        <li><b>20 min · cobrança.</b> Separe quem já deve ou já aceitou. Confira valor líquido, responsável e data de crédito.</li>
        <li><b>40 min · prospecção.</b> Selecione cinco decisores com necessidade e prazo. Comece pelos contatos quentes do EME Select e do EME Spatial.</li>
        <li><b>30 min · proposta.</b> Formalize escopo, sinal e prazo com o contato mais avançado. Registre o valor líquido e a próxima data no painel.</li>
      </ol>
      <div className={s.operationLinks}>
        <Link className={s.planLink} href="#w-opportunities">Registrar valor e data</Link>
        <Link className={s.planLink} href="/clientes?projeto=eme-select#prospeccao">Abrir contatos do EME Select</Link>
        <Link className={s.planLink} href="/clientes?projeto=eme-spatial#prospeccao">Abrir contatos do EME Spatial</Link>
        <Link className={s.planLink} href="/projetos/eme-select">Abrir caso EME Select</Link>
      </div>
      <details className={s.schedule} open>
        <summary>Ofertas para colocar na rua</summary>
        <dl>
          {offers.map(offer => <div key={offer.id}>
            <dt>{offer.name}</dt>
            <dd>{offer.buyer} {offer.offer} {offer.next} <Link className={s.operationTextLink}
              href={offer.id === 'atenda' ? '/produtos/atenda' : '/central?projeto=' + offer.id}>Abrir ficha</Link></dd>
          </div>)}
        </dl>
        <p className={s.note}>Agenda, EME, Helpu Local, Spatial AI, TravelPro e Central Trading entram na agenda comercial se houver comprador identificado, entrega demonstrável e data viável de pagamento.</p>
      </details>
      <details className={s.schedule}>
        <summary>Mensagem para abrir a primeira conversa</summary>
        <p className={s.note}>Oi, [nome]. Eu trabalho com implantação de catálogo e captação de contatos para imobiliárias. No EME Select, o Grupo MF ajudou a construir a identidade e a operação digital. Posso te mostrar o caso em 15 minutos? Antes, queria entender como vocês encaminham hoje os contatos que chegam pelos anúncios.</p>
      </details>
      <details className={s.schedule}>
        <summary>Calendário de fechamento</summary>
        <dl>
          <dt>30/11 a 04/12 · validar</dt><dd>Cobre o combinado e faça demonstrações. Depois de dois dias úteis, concentre as horas nas ofertas que chegaram a uma conversa de preço e data com quem decide.</dd>
          <dt>05 a 12/12 · fechar</dt><dd>Em cada proposta, confirme decisor, valor líquido do sinal, data de decisão e dia de crédito. Solicite aceite e sinal antes de reservar execução.</dd>
          <dt>13 a 18/12 · entregar</dt><dd>Conclua os marcos que liberam parcelas. Reconfirme os pagamentos com o financeiro do cliente.</dd>
          <dt>19 a 24/12 · receber</dt><dd>Priorize cobranças e entregas que destravam caixa no prazo. Confira o extrato e dê baixa pelo valor líquido.</dd>
          <dt>25/12 · conferir</dt><dd>Revise o saldo reservado e decida com base no valor já creditado.</dd>
        </dl>
        <p className={s.note}>Fechamento diário: conversas com decisor, propostas com valor e data, sinais combinados e caixa recebido.</p>
      </details>
      {uncovered > 0 && <details className={s.schedule}>
        <summary>Quantos sinais cobririam a parte em aberto</summary>
        <dl className={s.operationNumbers}>
          {[2500000, 5000000, 10000000].map(ticket => <div key={ticket}>
            <dt>{brl(ticket)} líquidos por sinal</dt><dd>{Math.ceil(uncovered / ticket)} sinais</dd>
          </div>)}
        </dl>
        <p className={s.note}>Cenários de volume com valores hipotéticos. O combinado entra nessa conta após confirmar a data com o comprador.</p>
      </details>}
    </div>
  )
}
