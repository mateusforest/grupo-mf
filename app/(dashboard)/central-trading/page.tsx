import { LocalWorkspace } from '@/components/local-workspace'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Central Trading | Grupo MF' }

export default async function Page({ searchParams }: { searchParams: Promise<{ sessao?: string; ferramenta?: string }> }) {
  const {sessao, ferramenta} = await searchParams
  return <LocalWorkspace app="central-de-trading" session={sessao} desktop={ferramenta === 'tradingview'} />
}
