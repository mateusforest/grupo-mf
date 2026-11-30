import type { Metadata } from 'next'
import { CaptureForm } from './capture-form'

export const metadata: Metadata = {
  title: 'Demonstrar catálogo imobiliário · Grupo MF',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

export default function CapturePage() {
  return <main className="mx-auto max-w-xl px-5 py-10 sm:py-16">
    <section className="space-y-5 rounded-2xl border bg-card p-5 shadow-card sm:p-8">
      <header className="space-y-2">
        <p className="text-sm font-semibold text-primary">Grupo MF</p>
        <h1 className="mf-workspace-title">Peça uma demonstração</h1>
        <p className="text-muted-foreground">Veja como uma imobiliária pode organizar seu catálogo e encaminhar os contatos que chegam pelos anúncios.</p>
      </header>
      <CaptureForm />
    </section>
  </main>
}
