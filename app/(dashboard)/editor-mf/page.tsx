import { LocalWorkspace } from '@/components/local-workspace'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Editor MF | Grupo MF' }

export default function Page() {
  return <LocalWorkspace app="editormf" />
}
