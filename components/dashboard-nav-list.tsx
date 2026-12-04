'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ChevronRight } from 'lucide-react'
import {
  getDashboardSections,
  isNavItemActive,
  settingsNavItem,
  type DashboardNavItem,
} from '@/components/dashboard-navigation'
import { cn } from '@/lib/utils'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

interface DashboardNavListProps {
  showPersonalGoal: boolean
  /** Desktop rail: icons only below lg, labels from lg up. */
  rail?: boolean
  onNavigate?: () => void
}

function NavLink({ item, active, rail, onNavigate }: { item: DashboardNavItem; active: boolean; rail: boolean; onNavigate?: () => void }) {
  const link = (
    <Link
      href={item.href}
      aria-label={rail ? item.name : undefined}
      aria-current={active ? 'page' : undefined}
      onClick={onNavigate}
      {...(item.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      className={cn(
        'group flex items-center gap-3 rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors',
        active
          ? 'bg-sidebar-accent text-sidebar-accent-foreground'
          : 'text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-foreground'
      )}
    >
      <item.icon
        aria-hidden="true"
        className={cn('size-[18px] shrink-0 transition-colors', active ? 'text-foreground' : 'text-muted-foreground group-hover:text-foreground')}
      />
      <span className={rail ? 'hidden lg:block' : undefined}>{item.name}</span>
      {item.external && <span className="sr-only"> (abre em nova aba)</span>}
    </Link>
  )

  if (!rail) return link
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right" className="lg:hidden">{item.name}</TooltipContent>
    </Tooltip>
  )
}

export function DashboardNavList({ showPersonalGoal, rail = false, onNavigate }: DashboardNavListProps) {
  const path = usePathname()
  const pathname = path === '/previa/mesa' ? '/' : path
  const sections = getDashboardSections(showPersonalGoal)
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({})

  return (
    <div className="flex flex-1 flex-col justify-between gap-4 overflow-y-auto">
      <div className="flex flex-col gap-3">
        {sections.map((section) => {
          const hasActive = section.items.some((item) => isNavItemActive(pathname, item.href))
          const open = !section.collapsible || hasActive || openSections[section.id]
          const listId = (rail ? 'rail-' : 'drawer-') + section.id

          return (
            <div key={section.id} className="flex flex-col gap-0.5">
              {section.collapsible ? (
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={listId}
                  onClick={() => setOpenSections((current) => ({ ...current, [section.id]: !open }))}
                  className={cn(
                    'flex items-center gap-1 rounded-md px-2.5 pb-1 pt-0.5 text-left text-[11px] font-semibold text-muted-foreground hover:text-foreground',
                    rail && 'justify-center lg:justify-start'
                  )}
                >
                  <ChevronRight aria-hidden="true" className={cn('size-3 shrink-0 transition-transform', open && 'rotate-90')} />
                  <span className={rail ? 'sr-only lg:not-sr-only' : undefined}>{section.name}</span>
                </button>
              ) : (
                <p className={cn('px-2.5 pb-1 pt-0.5 text-[11px] font-semibold text-muted-foreground', rail && 'sr-only lg:not-sr-only')}>
                  {section.name}
                </p>
              )}
              {rail && <span aria-hidden="true" className="mx-3 mb-1 border-t border-sidebar-border lg:hidden" />}
              {open && (
                <ul id={listId} className="flex flex-col gap-0.5">
                  {section.items.map((item) => (
                    <li key={item.href}>
                      <NavLink item={item} active={isNavItemActive(pathname, item.href)} rail={rail} onNavigate={onNavigate} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        })}
      </div>
      <NavLink item={settingsNavItem} active={isNavItemActive(pathname, settingsNavItem.href)} rail={rail} onNavigate={onNavigate} />
    </div>
  )
}
