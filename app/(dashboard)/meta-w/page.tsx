import 'server-only'

import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { GoalPanel } from '@/components/meta-w/panel'
import { getCompanyOwner } from '@/lib/company/server'
import { financialView, readPersonalGoal } from '@/lib/meta-w-server'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Meta W | Grupo MF',
  robots: { index: false, follow: false },
}

export default async function PersonalGoalPage() {
  const owner = await getCompanyOwner()
  if (!owner) notFound()

  const state = await readPersonalGoal(owner.id)
  if (!state) notFound()

  return <GoalPanel initial={financialView(state)} />
}
