import type { ReactNode } from 'react'
import { Header } from './header'
import { Sidebar } from './sidebar'
import '@/app/portal.css'

export function PortalShell({ children, email, personal }: { children: ReactNode; email?: string | null; personal: boolean }) {
  return (
    <div className="mf-portal">
      <a className="portal-skip" href="#workspace">Ir para o conteúdo</a>
      <Sidebar showPersonalGoal={personal} />
      <div className="portal-frame">
        <Header userEmail={email} showPersonalGoal={personal} />
        <main id="workspace" className="portal-content">{children}</main>
      </div>
    </div>
  )
}
