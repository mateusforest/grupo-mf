// Sistemas do Grupo MF que vivem em groupmf.com.br e têm entrada própria.
// Control Center e Faro usam a mesma conta do Grupo MF; o Trato tem conta própria de vendedor.
export type LoginSystem = {
  id: 'control-center' | 'faro' | 'trato'
  name: string
  description: string
  href: string
  /** Verdadeiro quando o sistema usa este mesmo formulário de login. */
  sharedLogin: boolean
  submitLabel: string
  title: string
}

export const LOGIN_SYSTEMS: LoginSystem[] = [
  {
    id: 'control-center', name: 'Control Center', description: 'Gestão do grupo',
    href: '/login', sharedLogin: true, submitLabel: 'Entrar no Control Center', title: 'Entre na sua conta.',
  },
  {
    id: 'faro', name: 'Faro', description: 'Mesa comercial',
    href: '/login?redirectTo=%2Ffaro', sharedLogin: true, submitLabel: 'Entrar no Faro', title: 'Entre no Faro.',
  },
  {
    id: 'trato', name: 'Trato', description: 'Conta de vendedor',
    href: '/trato/entrar', sharedLogin: false, submitLabel: '', title: '',
  },
]

export function selectedSystem(redirectTo: string | undefined): LoginSystem {
  return LOGIN_SYSTEMS.find(system => system.id === 'faro' && redirectTo === '/faro') ?? LOGIN_SYSTEMS[0]
}

// Produtos com domínio e login próprios: o atalho abre a entrada de cada um no site dele.
export type ProductShortcut = { id: string; name: string; href: string; logo: string }

export const PRODUCT_SHORTCUTS: ProductShortcut[] = [
  { id: 'atenda', name: 'Atenda', href: 'https://atendadot.com/login', logo: '/logos/atenda.png' },
  { id: 'eme', name: 'EME', href: 'https://www.meueme.com/login', logo: '/logos/eme.webp' },
  { id: 'eme-select', name: 'EME Select', href: 'https://www.emeselect.com/acesso-select', logo: '/logos/eme-select.webp' },
  { id: 'travelpro', name: 'TravelPro', href: 'https://www.usetravelpro.com/login.html', logo: '/logos/travelpro.webp' },
  { id: 'helpu-local', name: 'Helpu Local', href: 'https://helpulocal.com/cliente.html', logo: '/logos/helpu-local.png' },
  { id: 'pingou', name: 'Pingou', href: 'https://pingou-six.vercel.app/app/', logo: '/logos/pingou.png' },
]
