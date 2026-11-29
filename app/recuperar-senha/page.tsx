import type { Metadata } from 'next'
import { getAuthenticatedUser } from '@/lib/auth/session'
import { RequestRecoveryForm } from '../login/recovery-forms'

export const metadata: Metadata = {
  title: 'Recuperar senha | Grupo MF',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

export default async function RecoveryPage() {
  const user = await getAuthenticatedUser()
  return <RequestRecoveryForm accountEmail={user?.email} />
}
