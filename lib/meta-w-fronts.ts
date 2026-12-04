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
export const FRONTS_CHECKED_AT = '2026-12-04'

export const FRONTS: Front[] = [
  {
    id: 'pingou', name: 'Pingou', state: 'live', url: 'https://pingou-six.vercel.app', readiness: 95,
    missing: 'Funciona no modo gratuito. Para vender o Pro faltam WhatsApp, chave Pix, razão social, CNPJ e e-mail na configuração. As chaves de licença só existem nesta máquina, sem git nem cópia. Ligado ao painel do Grupo MF desde 02/12: o servidor só informa aparelhos com aviso diário e cadernos no Mercado Pago, hoje nenhum.',
    next: 'Informar os dados da empresa e fazer um Pix de teste de R$ 1 pelo celular.',
    waitsOnOwner: true,
  },
  {
    id: 'eme-select', name: 'Site novo Select', state: 'live', url: 'https://www.emeselect.com', readiness: 95,
    missing: 'A experiência editorial com catálogo ao vivo foi publicada direto no main em 02/12 (commit cf67eec), feita fora desta frente. O branch refino/landing-select, com a versão anterior da landing, ficou para trás e não entrou. O site tem cabeçalhos de segurança desde 02/12 e está ligado ao painel do Grupo MF, com visitas, anúncios e lançamentos. A receita reconhecida aparece zerada porque a imobiliária ainda não recebeu honorários. Desde 03/12 há 66 imobiliárias de Vacaria na mesa da EME Select no Faro, aguardando o primeiro contato.',
    next: 'Confirmar se o branch refino/landing-select ainda tem algo a aproveitar ou pode ser arquivado.',
    waitsOnOwner: true,
  },
  {
    id: 'eme-spatial', name: 'EME Spatial (visita 3D)', state: 'live', url: 'https://www.emespatial.com', readiness: 60,
    missing: 'O produto existe e tem um caso entregue, a visita 3D das duas casas da Bernardi & Feliciano, que está em uso e não deve ser alterada. Falta vender: nenhuma proposta foi enviada e o preço do piloto, de R$ 18 mil a R$ 45 mil por empreendimento com R$ 990 por mês depois, é só uma sugestão ainda não testada com cliente. Desde 03/12 as 45 incorporadoras de Vacaria estão na mesa do Faro com a mensagem de abertura pronta. As 41 empresas da pesquisa regional (Caxias, Farroupilha, Passo Fundo, Gramado e Lages) ainda não entraram na mesa.',
    next: 'Chamar as incorporadoras de Vacaria pelo Faro e confirmar o preço do piloto na primeira conversa.',
    waitsOnOwner: true,
  },
  {
    id: 'helpu-local', name: 'Helpu Local', state: 'live', url: 'https://helpulocal.com', readiness: 80,
    missing: 'Assinatura (R$ 89,90 por mês, com 60 dias grátis) e envio de e-mail estão prontos no código e testados com simulação. Faltam as contas no Stripe e no Resend, os registros de DNS e as chaves na Vercel. Os termos de uso aguardam os dados da empresa. Ligado ao painel do Grupo MF desde 02/12, com contas, anunciantes, visitas e cliques no WhatsApp.',
    next: 'Criar as contas do Stripe e do Resend e seguir o passo a passo do README.',
    waitsOnOwner: true,
  },
  {
    id: 'spatial-pomar', name: 'Pomar (software agro)', state: 'live', url: 'https://eme-spatial-pomar.vercel.app', readiness: 75,
    missing: 'O piloto está no ar e o código está em git, só nesta máquina, sem repositório remoto. Desde 04/12 o Pomar usa o banco próprio do Spatial, e não mais o do EME Select: a conta entra por código enviado ao e-mail e a rota de avisos responde pedindo a chave. Falta um primeiro login de verdade, que ainda não foi feito, e ajustar o e-mail do banco novo para mandar o código.',
    next: 'Entrar com uma conta de verdade, criar a empresa e decidir se o código vai para o GitHub.',
    waitsOnOwner: true,
  },
  {
    id: 'atenda', name: 'Atenda', state: 'live', url: 'https://atendadot.com', readiness: 80,
    missing: 'A franquia em respostas e os demais itens da versão candidata estão no pull request 36, com 190 testes passando e prévia pronta. Juntar publica em produção e passa a limitar quem usa mais de 3.000 respostas por mês. Termos e privacidade aguardam os dados da empresa. O pareamento com um WhatsApp real não foi testado de ponta a ponta. O Atenda ainda não publica no Instagram. Ligado ao painel do Grupo MF desde 02/12, com contas, empresas, leads, uso do Dot e receita paga de produção, hoje zerada. Desde 03/12 há 269 empresas de alto volume de Vacaria na mesa do Atenda no Faro, aguardando o primeiro contato.',
    next: 'Testar a prévia com um Dot real e decidir a junção do pull request 36.',
    waitsOnOwner: true,
  },
  {
    id: 'travelpro', name: 'TravelPro', state: 'live', url: 'https://www.usetravelpro.com', readiness: 80,
    missing: 'Auditoria geral de 02/12 com 400 de 400 testes passando, correções de segurança e produção sem erros nos sete dias anteriores. Restam pendências que dependem de decisão ou acesso, listadas em docs/auditoria-2026-12-02.md. Preço e entrada de clientes seguem sem definição. Ligado ao painel do Grupo MF desde 02/12, com agências e lançamentos. Falta o número de contas ativas porque a tabela de sessões, de uma migração de setembro, não existe no banco.',
    next: 'Decidir as pendências da auditoria e definir preço e entrada de clientes.',
    waitsOnOwner: true,
  },
  {
    id: 'editormf', name: 'Editor MF', state: 'local', readiness: 70,
    missing: 'Gera até 10 posts por vez, com imagem e legenda. Só a marca MSelect está cadastrada, o texto vem do modelo local e não há entrada por lista de títulos. O Postiz não está conectado, então nenhum post aprovado sai sozinho nas redes. A lista de Prospecção tem 7.803 contatos de Vacaria e, desde 03/12, o botão Enviar ao Faro; 380 já foram para as mesas.',
    next: 'Conectar o Postiz, com endereço e chave, e cadastrar as marcas dos produtos.',
    waitsOnOwner: true,
  },
  {
    id: 'escudo-mf', name: 'Escudo MF (anti hacker)', state: 'live', url: 'https://www.groupmf.com.br/ecossistema/escudo-mf', readiness: 85,
    missing: 'No ar desde 02/12 no site do Grupo MF, com página e download do pacote 1.0.2, sem os dados deste computador, como versão inicial gratuita e sem garantia. Quem baixa precisa ter o Python instalado, e o Windows pode desconfiar dos arquivos não assinados. O pacote ainda chama a porta 8765 de Central de Trading.',
    next: 'Divulgar o download e, se houver procura, fazer um instalador assinado.',
    waitsOnOwner: true,
  },
  {
    id: 'ventra-mini', name: 'Ventra (gerador eólico)', state: 'live', url: 'https://www.groupmf.com.br/ecossistema/ventra', readiness: 25,
    missing: 'Página de conceito no ar desde 02/12 no site do Grupo MF, como projeto em estudo, chamando parceiros e investidores pelo WhatsApp. Os números aparecem como estimativa de modelo e a página não promete economia na conta de luz, como conclui o próprio estudo de mercado. Não há protótipo construído.',
    next: 'Divulgar a página para construtoras e possíveis parceiros de fabricação ou licenciamento.',
    waitsOnOwner: true,
  },
  {
    id: 'faro', name: 'Faro (vendedor automático)', state: 'live', url: 'https://www.groupmf.com.br/faro', readiness: 60,
    missing: 'A mesa comercial está no ar no portal do Grupo MF: uma mesa por empresa, com a oferta, a caixa de interessados e os negócios por etapa. Desde 03/12 recebe contatos do Editor MF e tem o botão que abre o WhatsApp de quem opera a mesa com a mensagem de abertura pronta. Já estão na mesa 45 incorporadoras (EME Spatial), 66 imobiliárias (EME Select) e 269 empresas (Atenda), todas de Vacaria e ainda sem conversa. O Faro não envia mensagem sozinho. Faltam passar a conversa para o Dot do Atenda e fechar com proposta e cobrança.',
    next: 'Chamar as 45 incorporadoras da EME Spatial pelo botão do WhatsApp e registrar quem respondeu.',
    waitsOnOwner: true,
  },
  {
    id: 'trato', name: 'Trato (intermediador de vendas)', state: 'live', url: 'https://www.groupmf.com.br/trato', readiness: 40,
    missing: 'Está no ar no portal do Grupo MF: catálogo de anúncios, área do vendedor e link de convite para o dono aceitar sem criar conta. Desde 03/12 quem propôs não consegue responder ao próprio convite, o responsável deixa nome e contato ao decidir, e criar conta é só por código de convite. Falta abastecer o catálogo, o dono do anúncio confirmar a venda e o valor, e poder editar ou retirar anúncio e proposta. Decidido em 03/12: o Trato segue como produto separado do Faro.',
    next: 'Gerar o código de convite e chamar os primeiros vendedores.',
    waitsOnOwner: true,
  },
  {
    id: 'spatial-experience', name: 'Spatial Experience', state: 'live', url: 'https://www.emespatial.com', readiness: 40,
    missing: 'São cinco ideias de produto, em pausa por decisão do dono. A Visita 3D para comparar já existe em parte na Bernardi & Feliciano, que está em uso e não deve ser alterada. Radar de Compradores Ativos, Veja o Futuro Daqui, Lote + Casa e o stand de vendas digital ainda não foram construídos. A visita da Mantiqueira está pronta numa branch e fica parada por decisão do dono.',
    next: 'Retomar quando o dono decidir qual ideia vem primeiro.',
    waitsOnOwner: true,
  },
  {
    id: 'eme', name: 'EME (sistema dos corretores)', state: 'live', url: 'https://www.meueme.com', readiness: 75,
    missing: 'O banco ficou fora do ar em 02/12, das 06h18 até a restauração do projeto no Supabase, e voltou a responder. A produção roda o main de 18/11. O portal premium (13 commits, build ok, sem migração de banco, sem dependência nova) está pronto e com prévia na Vercel. Não há cópia de segurança do banco fora do Supabase. Ligado ao painel do Grupo MF desde 02/12, com corretores, leads, imóveis e assinaturas. A receita das mensalidades fica só no Stripe e não aparece. Os cabeçalhos de segurança estão no ar desde 02/12.',
    next: 'Testar a prévia com a sua conta de corretor e autorizar a publicação. Depois, ativar backups do banco.',
    waitsOnOwner: true,
  },
  {
    id: 'zupresa', name: 'Zupresa (surpresa interativa)', state: 'live', url: 'https://zupresa.higgsfield.app', readiness: 70,
    missing: 'No ar no Higgsfield: o criador grátis monta até três desafios, gera o link e o envio pelo WhatsApp, e o jogo funciona de ponta a ponta (testado em 02/12). A surpresa vai inteira no link, sem servidor, então quem tiver o link pode decodificar as respostas. A versão Premium de R$ 29,90 está com o checkout desligado, esperando os dados do vendedor e as condições comerciais. Não há código-fonte fora do Higgsfield, só o site publicado. Uma cópia do site publicado, testada fora do Higgsfield, está guardada desde 02/12 no repositório privado mateusforest/zupresa; as rotas de servidor do Premium não vêm nela.',
    next: 'Definir os dados do vendedor e o meio de pagamento para ligar o Premium, e guardar uma cópia do site publicado.',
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
