'use client'

import Link from 'next/link'
import Image from 'next/image'
import { DashboardNavList } from '@/components/dashboard-nav-list'

export function Sidebar({ showPersonalGoal }: { showPersonalGoal: boolean }) {
  return (
    <aside className="portal-sidebar fixed left-0 top-0 z-40 hidden h-dvh w-60 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
      <Link href="/" className="portal-brand" aria-label="Control Center — início">
        <Image src="/brand/grupo-mf-signature.webp" alt="Grupo MF" width={150} height={30} priority />
        <span>Control Center</span>
      </Link>
      {/* Navigation */}
      <nav aria-label="Control Center" className="flex min-h-0 flex-1 flex-col px-2.5 py-2 lg:px-3">
        <DashboardNavList showPersonalGoal={showPersonalGoal} rail />
      </nav>
    </aside>
  )
}
