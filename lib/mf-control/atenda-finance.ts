import 'server-only'

export type AtendaStripeReport = {
  paidCents: number
  monthCents: number
  payments: number
  capturedAt: string
}

export async function readAtendaStripe(): Promise<AtendaStripeReport | null> {
  const token = process.env.MF_ATENDA_FINANCE_TOKEN
  if (!token) return null

  try {
    const response = await fetch('https://atendadot.com/api/mf-finance', {
      headers: { Authorization: 'Bearer ' + token },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    })
    if (!response.ok) return null

    const report = await response.json()
    if (!report || ![report.paidCents, report.monthCents, report.payments].every(value =>
      Number.isSafeInteger(value) && value >= 0,
    ) || report.monthCents > report.paidCents || typeof report.capturedAt !== 'string' ||
      !Number.isFinite(Date.parse(report.capturedAt))) return null

    return report
  } catch {
    return null
  }
}
