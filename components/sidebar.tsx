'use client'

import Link from 'next/link'
import Image from 'next/image'
import { DashboardNavList } from '@/components/dashboard-nav-list'

export function Sidebar({ showPersonalGoal }: { showPersonalGoal: boolean }) {
  return (
    <aside className="fixed left-0 top-0 z-40 flex h-screen w-16 flex-col border-r border-sidebar-border bg-sidebar lg:w-60">
      {/* Logo */}
      <div className="flex h-16 items-center gap-2.5 px-4 lg:px-5">
        <Image
          src="/brand/grupo-mf-symbol.webp"
          alt="Grupo MF"
          width={512}
          height={288}
          className="size-8 shrink-0 rounded-md bg-white p-0.5 object-contain"
        />
        <span className="hidden text-sm font-semibold tracking-tight text-foreground lg:block">
          Control Center
        </span>
      </div>

      {/* Navigation */}
      <nav aria-label="Control Center" className="flex min-h-0 flex-1 flex-col px-2.5 py-2 lg:px-3">
        <DashboardNavList showPersonalGoal={showPersonalGoal} rail />
      </nav>

      {/* Bottom section */}
      <div className="p-3">
        <div className="hidden items-center gap-2.5 rounded-lg px-2 py-2 lg:flex">
          <div className="flex size-7 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
            MF
          </div>
          <div className="flex-1 truncate">
            <p className="truncate text-[13px] font-medium leading-tight">Marcus Ferreira</p>
            <p className="truncate text-xs text-muted-foreground">Founder</p>
          </div>
        </div>
      </div>
    </aside>
  )
}
