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
