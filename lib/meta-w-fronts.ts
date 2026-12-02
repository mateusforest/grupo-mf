export type FrontState = 'live' | 'local' | 'study' | 'missing'

export type Front = {
  id: string
  name: string
  state: FrontState
  /** Endereço público, quando a frente já está no ar. */
  url?: string
  /** De 0 a 100: estimativa de quanto a frente está pronta para vender ou publicar. Sem número quando não foi possível conferir. */
  readiness: number | null
  missing: string
  next: string
  /** Verdadeiro quando o próximo passo é um dado ou uma decisão que só o dono tem. */
  waitsOnOwner: boolean
}

// Estado conferido nas pastas, nos repositórios e nos endereços públicos.
// Ao revisar uma linha, atualize também esta data.
export const FRONTS_CHECKED_AT = '2026-12-02'

export const FRONTS: Front[] = [
  {
    id: 'pingou', name: 'Pingou', state: 'live', url: 'https://pingou-six.vercel.app', readiness: 95,
    missing: 'Funciona no modo gratuito. Para vender o Pro faltam WhatsApp, chave Pix, razão social, CNPJ e e-mail na configuração. As chaves de licença só existem nesta máquina, sem git nem cópia.',
    next: 'Informar os dados da empresa e fazer um Pix de teste de R$ 1 pelo celular.',
    waitsOnOwner: true,
  },
  {
    id: 'eme-select', name: 'Site novo Select', state: 'live', url: 'https://www.emeselect.com', readiness: 80,
    missing: 'O site em produção é o anterior. A landing nova está no branch refino/landing-select, com quatro arquivos alterados e um novo (residences.css) fora do commit. Sem ele o build quebra.',
    next: 'Fechar o commit, rodar o build e subir uma prévia para aprovação.',
    waitsOnOwner: false,
  },
  {
    id: 'helpu-local', name: 'Helpu Local', state: 'live', url: 'https://helpulocal.com', readiness: 80,
    missing: 'Assinatura (R$ 89,90 por mês, com 60 dias grátis) e envio de e-mail estão prontos no código e testados com simulação. Faltam as contas no Stripe e no Resend, os registros de DNS e as chaves na Vercel. Os termos de uso aguardam os dados da empresa.',
    next: 'Criar as contas do Stripe e do Resend e seguir o passo a passo do README.',
    waitsOnOwner: true,
  },
  {
    id: 'spatial-pomar', name: 'Spatial Pomar', state: 'live', url: 'https://eme-spatial-pomar.vercel.app', readiness: 75,
    missing: 'O piloto offline está no ar. Não está em git: só existe um zip de 29/11. Contas e alertas estão desligados e /api/alertas responde 404.',
    next: 'Colocar o código em git. Depois, decidir se o piloto liga contas e alertas.',
    waitsOnOwner: false,
  },
  {
    id: 'atenda', name: 'Atenda', state: 'live', url: 'https://atendadot.com', readiness: 70,
    missing: 'A versão candidata ainda não foi enviada ao GitHub. Termos e privacidade estão em rascunho. O pareamento com um WhatsApp real e o e-mail de transferência não foram testados de ponta a ponta. O Atenda ainda não publica no Instagram.',
    next: 'Subir a candidata numa prévia e validar cadastro, checkout e webhook.',
    waitsOnOwner: false,
  },
  {
    id: 'travelpro', name: 'TravelPro', state: 'live', url: 'https://www.usetravelpro.com', readiness: 80,
    missing: 'Auditoria geral de 02/12 com 400 de 400 testes passando, correções de segurança e produção sem erros nos sete dias anteriores. Restam pendências que dependem de decisão ou acesso, listadas em docs/auditoria-2026-12-02.md. Preço e entrada de clientes seguem sem definição.',
    next: 'Decidir as pendências da auditoria e definir preço e entrada de clientes.',
    waitsOnOwner: true,
  },
  {
    id: 'editormf', name: 'Editor MF', state: 'local', readiness: 70,
    missing: 'Gera até 10 posts por vez, com imagem e legenda. Só a marca MSelect está cadastrada, o texto vem do modelo local e não há entrada por lista de títulos. A publicação nas redes depende do Postiz conectado.',
    next: 'Cadastrar as marcas dos produtos e gerar o primeiro lote para aprovação.',
    waitsOnOwner: false,
  },
  {
    id: 'escudo-mf', name: 'Escudo MF (anti hacker)', state: 'local', readiness: 55,
    missing: 'A versão 1.0.2 funciona nesta máquina. Para distribuir falta retirar os registros com dados reais deste computador, generalizar o modo de demonstração, empacotar e ter uma página de download.',
    next: 'Montar o pacote limpo. Depois, decidir onde fica o download.',
    waitsOnOwner: false,
  },
  {
    id: 'ventra-mini', name: 'Ventra (gerador eólico)', state: 'study', readiness: 15,
    missing: 'Existem dossiê, viabilidade, simulação de fluxo e dados de vento de Vacaria em PDF. Não há página. O estudo de mercado conclui que, como gerador, o produto não se paga em cidade.',
    next: 'Decidir o que publicar: uma página do conceito ou o dossiê.',
    waitsOnOwner: true,
  },
  {
    id: 'faro', name: 'Faro (vendedor automático)', state: 'study', readiness: null,
    missing: 'Só existe a definição: a empresa define a oferta e as regras, e o Faro procura compradores, conduz a conversa e fecha. Não há código. A conversa pode usar o Atenda; faltam a fonte de oportunidades, os limites de autonomia e o fluxo de fechamento.',
    next: 'Escrever o plano da primeira versão, com um pacote do Spatial como oferta.',
    waitsOnOwner: false,
  },
  {
    id: 'trato', name: 'Trato (intermediador de vendas)', state: 'study', readiness: null,
    missing: 'Só existe a definição: o vendedor encontra um anúncio, propõe parceria e o dono aceita por link, sem criar conta. Não há código. A primeira versão são três telas: Oportunidades, link de aceite e Minhas parcerias.',
    next: 'Escrever o plano da primeira versão e decidir de onde vêm os primeiros anúncios.',
    waitsOnOwner: false,
  },
  {
    id: 'spatial-sales-force', name: 'Spatial Sales Force', state: 'missing', readiness: null,
    missing: 'Nenhuma pasta, rota ou branch usa esse nome. O EME Spatial está no ar, com links de visita e leads pelo WhatsApp, mas o portal é uma demonstração sem login. A visita da Mantiqueira responde 404: três commits ficaram fora do main.',
    next: 'Definir o que é o Sales Force: os links de visita que já existem ou um portal com dados reais.',
    waitsOnOwner: true,
  },
  {
    id: 'ulysses', name: 'Projeto Ulysses', state: 'missing', readiness: null,
    missing: 'Nenhuma pasta, arquivo ou repositório com esse nome nesta máquina, nem no portfólio de 27/11.',
    next: 'Indicar onde o projeto está ou descrever o que ele é.',
    waitsOnOwner: true,
  },
]

export function frontTotals(fronts: Front[]) {
  const waitingOnOwner = fronts.filter(front => front.waitsOnOwner).length
  return {
    total: fronts.length,
    live: fronts.filter(front => front.state === 'live').length,
    waitingOnOwner,
    readyToRun: fronts.length - waitingOnOwner,
  }
}
