import type { Metadata } from 'next'
import { hasPendingPasswordRecovery } from '@/lib/auth/recovery'
import { ResetPasswordForm } from '../login/recovery-forms'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Redefinir senha | Grupo MF',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const params = await searchParams
  const invalidLink = params.erro === 'link' || !await hasPendingPasswordRecovery()
  return <ResetPasswordForm invalidLink={invalidLink} />
}
