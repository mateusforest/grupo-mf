import {
  Activity,
  BarChart3,
  Beaker,
  Bell,
  BriefcaseBusiness,
  Building2,
  CandlestickChart,
  Clapperboard,
  DollarSign,
  Handshake,
  Package,
  Radar,
  Settings,
  Sparkles,
  Sun,
  Target,
  Users,
  UsersRound,
  type LucideIcon,
} from 'lucide-react'

export interface DashboardNavItem {
  name: string
  href: string
  icon: LucideIcon
  ownerOnly?: boolean
  /** Opens a separate system (its own login) instead of a Control Center page. */
  external?: boolean
}

export interface DashboardNavSection {
  id: 'hoje' | 'vendas' | 'produtos' | 'dinheiro' | 'fabrica'
  name: string
  /** Collapsed unless one of its pages is open. */
  collapsible?: boolean
  items: DashboardNavItem[]
}

const sections: DashboardNavSection[] = [
  {
    id: 'hoje',
    name: 'Hoje',
    items: [
      { name: 'Hoje', href: '/', icon: Sun },
      { name: 'Meta W', href: '/meta-w', icon: Target, ownerOnly: true },
      { name: 'Diretor IA', href: '/diretor', icon: Sparkles, ownerOnly: true },
      { name: 'Alertas', href: '/alertas', icon: Bell },
    ],
  },
  {
    id: 'vendas',
    name: 'Vendas',
    items: [
      { name: 'Central comercial', href: '/central', icon: BriefcaseBusiness, ownerOnly: true },
      { name: 'Clientes', href: '/clientes', icon: Users },
      { name: 'Faro', href: '/faro', icon: Radar, external: true },
      { name: 'Trato', href: '/trato', icon: Handshake, external: true },
    ],
  },
  {
    id: 'produtos',
    name: 'Produtos',
    items: [
      { name: 'Produtos', href: '/produtos', icon: Package },
      { name: 'Métricas conectadas', href: '/metricas', icon: BarChart3 },
      { name: 'Monitoramento', href: '/monitoramento', icon: Activity },
    ],
  },
  {
    id: 'dinheiro',
    name: 'Dinheiro',
    items: [{ name: 'Financeiro', href: '/financeiro', icon: DollarSign }],
  },
  {
    id: 'fabrica',
    name: 'Fábrica',
    collapsible: true,
    items: [
      { name: 'Editor MF', href: '/editor-mf', icon: Clapperboard, ownerOnly: true },
      { name: 'Equipe IA', href: '/equipe', icon: UsersRound },
      { name: 'IA', href: '/ia', icon: Sparkles },
      { name: 'MF Labs', href: '/labs', icon: Beaker },
      { name: 'Central Trading', href: '/central-trading', icon: CandlestickChart, ownerOnly: true },
      { name: 'Empresa digital', href: '/empresa', icon: Building2 },
    ],
  },
]

export const settingsNavItem: DashboardNavItem = { name: 'Configurações', href: '/configuracoes', icon: Settings }

export function getDashboardSections(showPersonalGoal: boolean): DashboardNavSection[] {
  return sections
    .map((section) => ({ ...section, items: section.items.filter((item) => !item.ownerOnly || showPersonalGoal) }))
    .filter((section) => section.items.length > 0)
}

export function isNavItemActive(pathname: string, href: string) {
  if (href === '/') return pathname === '/'
  return pathname === href || pathname.startsWith(href + '/')
}
