import Link from 'next/link'
import { summarize } from '@/lib/meta-w'
import { readPersonalGoal } from '@/lib/meta-w-server'

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 })

export async function CommercialDashboardCard({ ownerId }: { ownerId: string }) {
  const goal = await readPersonalGoal(ownerId).catch(() => null)
  const totals = goal && summarize(goal)
  return (
    <section aria-label="Central comercial e meta pessoal" className="mb-6 grid overflow-hidden rounded-xl border border-sidebar-border bg-sidebar text-white sm:grid-cols-[1.5fr_1fr]">
      <div className="p-5 lg:p-7">
        <h2 className="text-2xl font-semibold tracking-tight">Central comercial</h2>
        <p className="mt-1 text-sm text-sidebar-foreground">Projetos, compradores e próximas ações até 25/12.</p>
        {goal && totals && <div className="mt-4 max-w-md">
          <p className="text-sm">Entrada da BMW M3 CS <strong className="ml-2 text-[#a9e4f7]">{brl.format(totals.balance / 100)}</strong> de {brl.format(goal.targetCents / 100)}</p>
          <progress aria-label="Progresso da entrada da BMW" className="mt-2 block h-2 w-full accent-[#a9e4f7]" max={100} value={totals.progress} />
        </div>}
        <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
          <Link className="rounded-md bg-[#a9e4f7] px-4 py-2 font-semibold text-[#0b2a3d] hover:bg-[#e6f8ff]" href="/central">Abrir central comercial</Link>
          <Link className="underline underline-offset-4" href="/meta-w">Ver Meta W</Link>
        </div>
      </div>
      <div className="min-h-24 bg-white sm:min-h-full">
        <img src="/api/meta-w/foto" alt="BMW M3 CS Signal Green da meta pessoal" className="h-28 w-full object-contain sm:h-full sm:max-h-52" />
      </div>
    </section>
  )
}
