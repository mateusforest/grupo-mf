import { LocalWorkspace } from '@/components/local-workspace'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Central Trading | Grupo MF' }

export default function Page() {
  return <LocalWorkspace app="central-de-trading" />
}
