import { LocalWorkspace } from '@/components/local-workspace'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Central Trading | Grupo MF' }

export default async function Page({ searchParams }: { searchParams: Promise<{ sessao?: string }> }) {
  return <LocalWorkspace app="central-de-trading" session={(await searchParams).sessao} />
}
