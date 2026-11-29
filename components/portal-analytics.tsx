'use client'

import { Analytics } from '@vercel/analytics/next'
import { usePathname } from 'next/navigation'

function isRecoveryPage(pathname: string) {
  return /^\/(recuperar-senha|redefinir-senha)\/?$/.test(pathname)
}

export function PortalAnalytics() {
  const pathname = usePathname()
  if (isRecoveryPage(pathname)) return null
  return <Analytics beforeSend={event => isRecoveryPage(new URL(event.url, window.location.origin).pathname) ? null : event} />
}
