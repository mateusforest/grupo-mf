import type { ReactNode } from 'react'
import { SiteHeader } from './site-header'
import { SiteFooter } from './site-footer'
import '@/app/home.css'

export function EditorialPage({ children }: { children: ReactNode }) {
  return (
    <div className="mf-public mf-editorial min-h-screen font-sans">
      <SiteHeader />
      <main id="conteudo">{children}</main>
      <SiteFooter />
    </div>
  )
}
