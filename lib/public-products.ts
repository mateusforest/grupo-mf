export interface ProductCapability {
  title: string
  description: string
}
export interface PublicProduct {
  id: string
  name: string
  category: string
  logo: string
  description: string
  headline: string
  introduction: string
  audience: string
  capabilities: ProductCapability[]
  externalUrl?: string
  inDevelopment?: boolean
  status?: string
  labSummary?: string
  /** Arquivo para baixar direto da página, no lugar da conversa pelo WhatsApp. */
  download?: { href: string; label: string; note: string }
  /** Aviso mostrado logo abaixo da apresentação, para não prometer além do que o produto entrega. */
  notice?: string
}

export const publicProducts: PublicProduct[] = [
  {
    id: 'atenda',
    name: 'Atenda',
    category: 'Atendimento com IA',
    logo: '/editorial/atenda-dot.webp',
    description: 'O Dot ajuda empresas a atender clientes pelo WhatsApp.',
    headline: 'Dê um parceiro à sua equipe de atendimento.',
    introduction: 'O Atenda reúne conversas, agentes de IA e informações da empresa. A equipe pode testar o Dot com as orientações da marca e acompanhar o atendimento pelo painel.',
    audience: 'Empresas e equipes que atendem clientes pelo WhatsApp.',
    externalUrl: 'https://atendadot.com/',
    capabilities: [
      { title: 'Preparar o agente', description: 'Configure as orientações que o Dot usa para responder aos clientes.' },
      { title: 'Testar conversas', description: 'Experimente o atendimento e revise as respostas com a equipe.' },
      { title: 'Conectar o WhatsApp', description: 'Vincule o canal de atendimento ao painel da empresa.' },
    ],
  },
  {
    id: 'helpu-local',
    name: 'Helpu Local',
    category: 'Comércio local',
    logo: '/logos/helpu-local.webp',
    description: 'Um guia para encontrar lojas, serviços e eventos em Vacaria.',
    headline: 'Descubra o que tem perto de você.',
    introduction: 'O Helpu Local reúne o comércio de Vacaria, no Rio Grande do Sul. Moradores encontram empresas, consultam seus catálogos e falam diretamente com quem vende.',
    audience: 'Moradores, comerciantes e prestadores de serviços de Vacaria.',
    externalUrl: 'https://helpulocal.com/',
    capabilities: [
      { title: 'Encontrar', description: 'Explore negócios e serviços por categoria.' },
      { title: 'Consultar', description: 'Conheça produtos, ofertas e eventos da cidade.' },
      { title: 'Falar com a loja', description: 'Combine pedidos e reservas diretamente com a empresa.' },
    ],
  },
  {
    id: 'pingou',
    name: 'Pingou',
    category: 'Rotina de cobrança',
    logo: '/logos/pingou.webp',
    description: 'Um caderno digital para organizar cobranças e retomar orçamentos pelo WhatsApp.',
    headline: 'Veja com quem falar hoje.',
    introduction: 'O Pingou organiza os próximos contatos do comerciante. A lista diária reúne cobranças e orçamentos que merecem acompanhamento, com mensagens que a pessoa revisa antes de enviar.',
    audience: 'Comerciantes e profissionais que acompanham clientes pelo celular.',
    externalUrl: 'https://pingou-six.vercel.app/',
    capabilities: [
      { title: 'Anotar', description: 'Registre o que precisa receber ou acompanhar.' },
      { title: 'Priorizar', description: 'Consulte a lista de contatos do dia.' },
      { title: 'Retomar a conversa', description: 'Prepare a mensagem de acompanhamento para o WhatsApp.' },
    ],
  },
  {
    id: 'cos',
    labSummary: 'Um sistema conversacional para organizar o trabalho das equipes.',
    status: 'Em desenvolvimento',
    inDevelopment: true,
    name: 'COS',
    category: 'Inteligência operacional',
    logo: '/logos/cos.webp',
    description:
      'Em desenvolvimento: um sistema operacional conversacional para simplificar operações.',
    headline: 'Menos complexidade. Mais espaço para fazer.',
    introduction:
      'O COS está em desenvolvimento no Grupo MF. Estamos explorando uma abordagem conversacional para aproximar pessoas, informações e operações, com a simplicidade como ponto de partida.',
    audience:
      'Equipes e negócios que buscam uma forma mais simples de lidar com suas operações.',
    capabilities: [
      {
        title: 'Conversar',
        description:
          'Uma abordagem conversacional para tornar a interação com a tecnologia mais natural.',
      },
      {
        title: 'Conectar',
        description:
          'Integração como princípio para aproximar as diferentes partes de uma operação.',
      },
      {
        title: 'Simplificar',
        description:
          'Foco nos fluxos de trabalho e nos problemas que realmente precisam ser resolvidos.',
      },
    ],
  },
  {
    id: 'travelpro',
    externalUrl: 'https://www.usetravelpro.com/',
    name: 'TravelPro',
    category: 'Gestão de turismo',
    logo: '/logos/travelpro.webp',
    description:
      'Sistema Operacional com IA para agências de viagens e turismo.',
    headline: 'Mais inteligência para quem conecta destinos.',
    introduction:
      'O TravelPro leva a visão de um sistema operacional com inteligência artificial para o universo das agências de viagens. Tecnologia pensada a partir da rotina de quem trabalha com turismo.',
    audience: 'Agências de viagens e profissionais do turismo.',
    capabilities: [
      {
        title: 'Operação',
        description:
          'Uma proposta orientada aos desafios de organização e gestão das agências.',
      },
      {
        title: 'Inteligência',
        description:
          'IA aplicada ao contexto do turismo, aproximando tecnologia e conhecimento do negócio.',
      },
      {
        title: 'Experiência',
        description:
          'Simplicidade para que a equipe possa dedicar atenção ao que importa: cada viagem.',
      },
    ],
  },
  {
    id: 'travelmatch',
    name: 'TravelMatch',
    category: 'Conexões inteligentes',
    logo: '/logos/travelmatch.webp',
    description:
      'Marketplace inteligente que conecta viajantes e agências com precisão.',
    headline: 'A viagem certa começa com uma boa conexão.',
    introduction:
      'O TravelMatch aproxima quem quer viajar de quem pode ajudar a construir essa experiência. Um marketplace pensado para criar conexões mais relevantes entre viajantes e agências.',
    audience:
      'Viajantes em busca de possibilidades e agências que querem alcançar novos públicos.',
    capabilities: [
      {
        title: 'Descobrir',
        description:
          'Um ponto de encontro entre interesses de viagem e o conhecimento das agências.',
      },
      {
        title: 'Conectar',
        description:
          'Relevância como ponto de partida para aproximar as duas pontas do mercado.',
      },
      {
        title: 'Criar possibilidades',
        description:
          'Tecnologia a serviço de novas oportunidades para quem viaja e quem trabalha com turismo.',
      },
    ],
  },
  {
    id: 'vuei',
    name: 'VUEI',
    category: 'Experiência de viagem',
    logo: '/logos/vuei.webp',
    description:
      'Toda a viagem em um único link. Organize, compartilhe e viva melhor.',
    headline: 'Sua viagem. Um link. Tudo mais simples.',
    introduction:
      'O VUEI organiza a experiência de viagem em um único lugar. Uma forma simples de reunir o que importa e compartilhar os planos com quem vai fazer parte deles.',
    audience:
      'Pessoas que querem organizar e compartilhar suas viagens com mais clareza.',
    capabilities: [
      {
        title: 'Organizar',
        description:
          'Uma visão mais clara da viagem, com as informações reunidas em um só lugar.',
      },
      {
        title: 'Compartilhar',
        description:
          'Um único link para aproximar as pessoas dos planos da viagem.',
      },
      {
        title: 'Viver',
        description:
          'Menos informações dispersas. Mais atenção à experiência de estar em outro lugar.',
      },
    ],
  },
  {
    id: 'eme',
    externalUrl: 'https://www.meueme.com/',
    name: 'EME',
    category: 'Tecnologia imobiliária',
    logo: '/logos/eme.webp',
    description:
      'Sistema Operacional do corretor de imóveis moderno e inteligente.',
    headline: 'Uma nova forma de pensar a operação imobiliária.',
    introduction:
      'O EME aproxima tecnologia e mercado imobiliário. Um sistema operacional pensado para o profissional que precisa conectar sua rotina, seus relacionamentos e sua operação.',
    audience: 'Corretores de imóveis e profissionais do mercado imobiliário.',
    capabilities: [
      {
        title: 'Organização',
        description:
          'Tecnologia orientada à rotina e aos desafios de quem trabalha com imóveis.',
      },
      {
        title: 'Conexão',
        description:
          'Uma visão integrada do trabalho, dos relacionamentos e das oportunidades.',
      },
      {
        title: 'Evolução',
        description:
          'Simplicidade e inteligência como base para uma operação mais moderna.',
      },
    ],
  },
  {
    id: 'eme-spatial',
    name: 'EME Spatial',
    category: 'Experiências imersivas em 3D',
    logo: '/logos/eme-spatial.webp',
    description:
      'Espaços que viram experiências. Explore e apresente projetos em 3D pelo navegador.',
    headline: 'Seu projeto. Uma nova perspectiva.',
    introduction:
      'Criado pelo Grupo MF, o EME Spatial transforma ideias, plantas e modelos em experiências imersivas em 3D. Uma nova maneira de explorar ambientes e apresentar projetos antes de existirem.',
    audience:
      'Profissionais e empresas que desejam apresentar espaços, projetos arquitetônicos e possibilidades de forma imersiva.',
    externalUrl: 'https://www.emespatial.com/',
    capabilities: [
      {
        title: 'Percorrer espaços',
        description:
          'Explore interiores e exteriores e descubra o projeto por diferentes perspectivas.',
      },
      {
        title: 'Visualizar escolhas',
        description:
          'Experimente materiais, mobiliário e cenários de luz, conforme o escopo de cada experiência.',
      },
      {
        title: 'Apresentar por um link',
        description:
          'Compartilhe a experiência pelo navegador e aproxime seus clientes do projeto.',
      },
    ],
  },
  {
    id: 'escudo-mf',
    labSummary: 'Um diagnóstico de segurança do Windows 11, explicado em português.',
    status: 'Versão inicial disponível',
    inDevelopment: true,
    name: 'Escudo MF',
    category: 'Segurança do computador',
    logo: '/logos/escudo-mf.webp',
    description:
      'Checagem de segurança para Windows 11 que só lê, explica cada achado e não altera nada.',
    headline: 'Saiba como está o seu computador. Sem mexer em nada.',
    introduction:
      'O Escudo MF roda dez verificações de leitura no Windows 11 e mostra um painel com pontuação de 0 a 100: Defender, firewall, portas abertas, programas que iniciam sozinhos, administradores, logons falhos e mais. Cada achado vem explicado em português, com um comando sugerido que você revisa e decide se executa.',
    audience:
      'Pessoas e pequenas empresas que querem entender a segurança do próprio computador com Windows 11, sem instalar um antivírus a mais.',
    capabilities: [
      {
        title: 'Só lê',
        description:
          'Não encerra processos, não apaga arquivos, não desativa serviços e não executa os comandos que sugere.',
      },
      {
        title: 'Fica no seu computador',
        description:
          'Funciona só em 127.0.0.1, sem telemetria e sem enviar nada para a nuvem. Linhas de comando com senhas ou chaves são ocultadas.',
      },
      {
        title: 'Compara com o tempo',
        description:
          'Salve uma referência e veja o que mudou depois: portas, inicialização, administradores e arquivo hosts.',
      },
    ],
    download: {
      href: '/downloads/escudo-mf-1.0.2.zip',
      label: 'Baixar o Escudo MF 1.0.2',
      note: 'Arquivo .zip de 60 KB para Windows 11. Precisa do Python instalado. Os arquivos não são assinados, então o Windows pode pedir confirmação ao abrir.',
    },
    notice:
      'Versão inicial e gratuita, sem garantia. O Escudo aponta riscos, mas não substitui um antivírus nem corrige nada sozinho.',
  },
  {
    id: 'ventra',
    labSummary: 'Uma coluna eólica residencial que explora a relação entre vento e design.',
    status: 'Conceito em estudo',
    inDevelopment: true,
    name: 'Ventra',
    category: 'Energia e design',
    logo: '/logos/ventra.webp',
    description:
      'Coluna eólica residencial em estudo: um objeto de design que também gera energia com vento livre.',
    headline: 'A quieter, kinder wind.',
    introduction:
      'A Ventra Mini é uma coluna branca de 1,80 m de altura por 0,60 m de diâmetro, sobre uma base de concreto. Por dentro, um rotor helicoidal de três pás; por fora, oito fendas verticais que pegam vento de qualquer direção. Está em fase de estudo, com dossiê técnico, simulação de fluxo e dados de vento de Vacaria.',
    audience:
      'Construtoras, condomínios, empresas e casas que querem uma peça de identidade sustentável, e parceiros interessados em desenvolver, fabricar ou licenciar o projeto.',
    capabilities: [
      {
        title: 'Design primeiro',
        description:
          'Uma coluna esguia e silenciosa, pensada como peça de terraço, jardim, entrada de empresa ou área comum.',
      },
      {
        title: 'Vento de qualquer lado',
        description:
          'Fendas em volta de todo o cilindro levam o vento ao rotor sem depender da direção.',
      },
      {
        title: 'Números honestos',
        description:
          'Cerca de 185 W com vento forte de 11 m/s, por estimativa de modelo. Em área urbana a geração é pequena; o melhor desempenho é ao ar livre, com vento constante.',
      },
    ],
    notice:
      'Conceito em estudo, ainda sem protótipo construído. Os números são estimativas de modelo, não medições, e a Ventra não foi pensada para reduzir a conta de luz.',
  },
  {
    id: 'faro',
    name: 'Faro',
    category: 'Operação comercial',
    status: 'Acesso com conta',
    logo: '/logos/faro.webp',
    externalUrl: '/faro',
    description: 'Mesa comercial para acompanhar oportunidades e próximos contatos.',
    headline: 'Cada negociação com um próximo passo.',
    introduction: 'O Faro reúne a oferta da empresa, os interessados que aceitaram contato e o histórico de cada negociação em uma mesa comercial.',
    audience: 'Equipes que acompanham oportunidades de venda.',
    capabilities: [
      { title: 'Definir a oferta', description: 'Registre o que a empresa oferece e quem procura esse produto ou serviço.' },
      { title: 'Acompanhar negócios', description: 'Organize os interessados pelo estágio da conversa, do primeiro sinal à proposta.' },
      { title: 'Planejar o retorno', description: 'Anote a próxima ação de cada negociação e a data do contato.' },
    ],
  },
  {
    id: 'trato',
    name: 'Trato',
    category: 'Intermediação de vendas',
    status: 'Em desenvolvimento',
    logo: '/logos/trato.webp',
    externalUrl: '/trato',
    description: 'Catálogo de anúncios e convites para intermediar vendas.',
    headline: 'Um anúncio começa com um acordo.',
    introduction: 'O Trato aproxima quem tem algo para vender de quem vai intermediar a venda. O vendedor prepara o anúncio e convida o proprietário a revisar a oferta.',
    audience: 'Proprietários e profissionais que trabalham com intermediação de vendas.',
    capabilities: [
      { title: 'Preparar', description: 'Monte o anúncio na área do vendedor.' },
      { title: 'Convidar', description: 'Compartilhe o convite para o proprietário revisar os termos.' },
      { title: 'Explorar', description: 'Consulte as ofertas publicadas no catálogo.' },
    ],
  },
  {
    id: 'pomar',
    name: 'Pomar',
    category: 'Tecnologia no campo',
    status: 'Piloto',
    logo: '/logos/pomar.webp',
    externalUrl: 'https://eme-spatial-pomar.vercel.app/',
    description: 'Talhões, imagens de satélite e vistorias de campo.',
    headline: 'Do mapa à vistoria de campo.',
    introduction: 'O piloto do Pomar reúne a delimitação de talhões, a comparação de imagens Sentinel-2 e as observações feitas durante a vistoria.',
    audience: 'Produtores e técnicos que acompanham áreas de cultivo.',
    capabilities: [
      { title: 'Marcar o talhão', description: 'Delimite a área de interesse com GPS.' },
      { title: 'Comparar imagens', description: 'Observe a área em imagens de satélite de diferentes datas.' },
      { title: 'Levar ao campo', description: 'Use o mapa para orientar a vistoria do talhão.' },
    ],
  },
  {
    id: 'zupresa',
    name: 'Zupresa',
    category: 'Experiência interativa',
    logo: '/logos/zupresa.webp',
    externalUrl: 'https://zupresa.higgsfield.app',
    description: 'Uma mensagem vira um jogo de desafios para compartilhar.',
    headline: 'Uma surpresa que se revela jogando.',
    introduction: 'Com o Zupresa, você prepara uma mensagem e cria até três desafios. Quem recebe o link joga e descobre a surpresa no final.',
    audience: 'Pessoas que querem contar uma novidade ou preparar uma surpresa pessoal.',
    capabilities: [
      { title: 'Escrever', description: 'Escolha a mensagem que será revelada no final.' },
      { title: 'Criar desafios', description: 'Prepare as perguntas que levam à surpresa.' },
      { title: 'Compartilhar', description: 'Envie o link do jogo pelo WhatsApp.' },
    ],
  },
]

export const portfolioProducts = publicProducts.filter(product => !product.inDevelopment)
export const developmentProducts = publicProducts.filter(product => product.inDevelopment)

export const selectProject = {
  id: 'eme-select',
  name: 'EME Select',
  logo: '/logos/eme-select.webp',
  website: 'https://www.emeselect.com/',
  description:
    'Uma empresa imobiliária independente. Uma presença digital construída em parceria com o Grupo MF.',
  work: [
    {
      title: 'Identidade visual',
      description:
        'Construção da linguagem visual da marca e de sua presença no ambiente digital.',
    },
    {
      title: 'Tecnologia e site',
      description:
        'Desenvolvimento da estrutura tecnológica e do site que apresenta a empresa e seu portfólio de imóveis.',
    },
    {
      title: 'Operação digital',
      description:
        'Estruturação da experiência e da operação digital em conjunto com a empresa parceira.',
    },
  ],
}

export function productHref(id: string) {
  return '/ecossistema/' + id
}
export const selectProjectHref = '/projetos/eme-select'
