import type { Metadata } from 'next'
import { RequestRecoveryForm } from '../login/recovery-forms'

export const metadata: Metadata = {
  title: 'Recuperar senha | Grupo MF',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

export default function RecoveryPage() {
  return <RequestRecoveryForm />
}
