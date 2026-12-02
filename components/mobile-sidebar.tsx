'use client'

import Link from 'next/link'
import Image from 'next/image'
import { DashboardNavList } from '@/components/dashboard-nav-list'
import { SheetTitle } from '@/components/ui/sheet'

interface MobileSidebarProps {
  showPersonalGoal: boolean
  onNavigate?: () => void
}

export function MobileSidebar({ showPersonalGoal, onNavigate }: MobileSidebarProps) {
  return (
    <div className="flex h-full flex-col bg-sidebar">
      {/* Logo */}
      <div className="flex h-16 items-center gap-2.5 px-5">
        <Image
          src="/brand/grupo-mf-symbol.webp"
          alt="Grupo MF"
          width={512}
          height={288}
          className="size-8 shrink-0 rounded-md bg-white p-0.5 object-contain"
        />
        <SheetTitle className="text-sm font-semibold tracking-tight text-foreground">
          Control Center
        </SheetTitle>
      </div>

      {/* Navigation */}
      <nav aria-label="Control Center" className="flex min-h-0 flex-1 flex-col px-3 py-2">
        <DashboardNavList showPersonalGoal={showPersonalGoal} onNavigate={onNavigate} />
      </nav>

      {/* Bottom section */}
      <div className="p-3">
        <div className="flex items-center gap-2.5 rounded-lg px-2 py-2">
          <div className="flex size-7 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
            MF
          </div>
          <div className="flex-1 truncate">
            <p className="truncate text-[13px] font-medium leading-tight">Marcus Ferreira</p>
            <p className="truncate text-xs text-muted-foreground">Founder</p>
          </div>
        </div>
      </div>
    </div>
  )
}
