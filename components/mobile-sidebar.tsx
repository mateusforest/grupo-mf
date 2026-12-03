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
    <div className="portal-sidebar flex h-full flex-col bg-sidebar">
      <SheetTitle className="sr-only">Control Center</SheetTitle>
      <Link onClick={onNavigate} href="/" className="portal-brand" aria-label="Control Center — início">
        <Image src="/brand/grupo-mf-signature.webp" alt="Grupo MF" width={150} height={30} priority />
        <span>Control Center</span>
      </Link>
      {/* Navigation */}
      <nav aria-label="Control Center" className="flex min-h-0 flex-1 flex-col px-3 py-2">
        <DashboardNavList showPersonalGoal={showPersonalGoal} onNavigate={onNavigate} />
      </nav>
    </div>
  )
}
