import type { describeFinanceSource } from '@/lib/mf-control/finance-source'
import { formatFinanceDate } from './atenda-stripe-card'

export function FinanceSourceStatus({ info }: { info: ReturnType<typeof describeFinanceSource> }) {
  const tones = {
    confirmed: 'bg-primary/10 text-primary',
    neutral: 'bg-muted text-muted-foreground',
    attention: 'border border-border bg-card text-warning',
  }

  return <div className="space-y-1.5">
    <div className="flex flex-wrap items-center gap-1.5">
      <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${tones[info.tone]}`}>{info.label}</span>
      {info.stale && <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${tones.attention}`}>Coleta atrasada</span>}
    </div>
    {info.capturedAt && <p className="text-xs text-muted-foreground">
      {info.source && <>{info.source} · </>}
      <time dateTime={info.capturedAt}>{formatFinanceDate(info.capturedAt)}</time>
    </p>}
  </div>
}
