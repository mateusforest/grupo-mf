import {
  LayoutDashboard,
  Package,
  CandlestickChart,
  Clapperboard,
  DollarSign,
  Target,
  BriefcaseBusiness,
  Users,
  Sparkles,
  Activity,
  Bell,
  Beaker,
  UsersRound,
  Settings,
  Building2,
  BarChart3,
} from 'lucide-react'

const navigation = [
  { name: 'Overview', href: '/', icon: LayoutDashboard },
  { name: 'Diretor IA', href: '/diretor', icon: Sparkles, ownerOnly: true },
  { name: 'Central comercial', href: '/central', icon: BriefcaseBusiness, ownerOnly: true },
  { name: 'Central Trading', href: '/central-trading', icon: CandlestickChart, ownerOnly: true },
  { name: 'Editor MF', href: '/editor-mf', icon: Clapperboard, ownerOnly: true },
  { name: 'Produtos', href: '/produtos', icon: Package },
  { name: 'Métricas conectadas', href: '/metricas', icon: BarChart3 },
  { name: 'Empresa digital', href: '/empresa', icon: Building2 },
  { name: 'Financeiro', href: '/financeiro', icon: DollarSign },
  { name: 'Meta W', href: '/meta-w', icon: Target, ownerOnly: true },
  { name: 'Clientes', href: '/clientes', icon: Users },
  { name: 'IA', href: '/ia', icon: Sparkles },
  { name: 'Monitoramento', href: '/monitoramento', icon: Activity },
  { name: 'Alertas', href: '/alertas', icon: Bell },
  { name: 'MF Labs', href: '/labs', icon: Beaker },
  { name: 'Equipe', href: '/equipe', icon: UsersRound },
  { name: 'Configurações', href: '/configuracoes', icon: Settings },
]

export function getDashboardNavigation(showPersonalGoal: boolean) {
  return navigation.filter((item) => !item.ownerOnly || showPersonalGoal)
}
