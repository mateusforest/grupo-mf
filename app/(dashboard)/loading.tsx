// Aparece na hora em que se clica no menu, enquanto a página busca os dados.
export default function DashboardLoading() {
  return (
    <div role="status" aria-live="polite" className="mf-workspace">
      <span className="sr-only">Carregando…</span>
      <div aria-hidden="true" className="h-8 w-48 animate-pulse rounded-md bg-muted" />
      <div aria-hidden="true" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map(i => <div key={i} className="h-28 animate-pulse rounded-xl border border-border bg-card" />)}
      </div>
      <div aria-hidden="true" className="h-64 animate-pulse rounded-xl border border-border bg-card" />
    </div>
  )
}
