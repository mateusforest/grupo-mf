// Contas de recebimento do grupo (Stripe, Mercado Pago, banco), só para leitura.
// Sem dependências do Next, para ser testado direto pelo Node.
//
// Cada conta é ligada por uma variável no servidor:
//   MF_STRIPE_KEY_<NOME>  chave restrita do Stripe (rk_live_...), só com leitura de saldo e cobranças
//   MF_MP_TOKEN_<NOME>    token de acesso do Mercado Pago
// O <NOME> vira o nome da conta na tela: MF_STRIPE_KEY_EME_SELECT aparece como "Eme Select".

export type Money = Record<string, number>

export type PaymentAccount = {
  id: string
  provider: 'stripe' | 'mercadopago' | 'bank'
  label: string
  status: 'ok' | 'refused' | 'unauthorized' | 'unavailable' | 'manual'
  message: string
  monthGross: Money
  monthNet: Money | null
  monthCount: number
  truncated: boolean
  available: Money | null
  pending: Money | null
  capturedAt: string
}

// Contas de banco conhecidas. Não há leitura automática: ver a mensagem na tela.
export const BANK_ACCOUNTS = [
  { id: 'sicredi-grupo-mf', label: 'Sicredi · Grupo MF' },
  { id: 'sicredi-eme-select', label: 'Sicredi · EME Select' },
]

const PREFIXES = { stripe: 'MF_STRIPE_KEY_', mercadopago: 'MF_MP_TOKEN_' } as const
const MAX_PAGES = 5

export function accountLabel(suffix: string) {
  return suffix.split('_').filter(Boolean)
    .map(word => word.length <= 3 ? word : word[0] + word.slice(1).toLowerCase()).join(' ')
}

export function configuredAccounts(env: Record<string, string | undefined>) {
  const found: { id: string; provider: 'stripe' | 'mercadopago'; label: string; key: string }[] = []
  for (const provider of ['stripe', 'mercadopago'] as const) {
    const prefix = PREFIXES[provider]
    for (const name of Object.keys(env).sort()) {
      const key = env[name]?.trim()
      const suffix = name.slice(prefix.length)
      if (!name.startsWith(prefix) || !key || !/^[A-Z0-9_]{1,40}$/.test(suffix)) continue
      found.push({ id: provider + '-' + suffix.toLowerCase().replace(/_/g, '-'), provider, label: accountLabel(suffix), key })
    }
  }
  return found
}

// Início do mês no horário de São Paulo (UTC-3, sem horário de verão).
export function monthStart(now = new Date()) {
  const local = new Date(now.getTime() - 3 * 3600_000)
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1, 3))
}

const add = (total: Money, currency: unknown, cents: number) => {
  const code = typeof currency === 'string' && /^[a-zA-Z]{3}$/.test(currency) ? currency.toUpperCase() : 'BRL'
  total[code] = (total[code] ?? 0) + cents
}

function base(account: { id: string; provider: PaymentAccount['provider']; label: string }, now: Date): PaymentAccount {
  return {
    id: account.id, provider: account.provider, label: account.label, status: 'ok', message: '',
    monthGross: {}, monthNet: null, monthCount: 0, truncated: false, available: null, pending: null,
    capturedAt: now.toISOString(),
  }
}

async function getJson(url: string, key: string, request: typeof fetch) {
  // Endereços fixos; redirecionamento recusado para a chave não vazar.
  const response = await request(url, {
    cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12_000),
    headers: { authorization: 'Bearer ' + key, accept: 'application/json' },
  })
  if (response.status === 401 || response.status === 403) {
    await response.body?.cancel()
    return { denied: true as const, body: null }
  }
  if (!response.ok) {
    await response.body?.cancel()
    throw new Error('HTTP ' + response.status)
  }
  return { denied: false as const, body: await response.json() as Record<string, unknown> }
}

const DENIED = 'A chave foi recusada. Confira se ela continua ativa e com permissão de leitura.'
const DOWN = 'A conta não respondeu nesta consulta.'

export async function readStripe(
  account: { id: string; label: string; key: string }, request: typeof fetch = fetch, now = new Date(),
): Promise<PaymentAccount> {
  const result = base({ ...account, provider: 'stripe' }, now)
  // Só chave restrita: uma chave secreta completa pode mover dinheiro e não deve ficar aqui.
  if (!/^rk_live_[A-Za-z0-9]{16,}$/.test(account.key)) {
    return { ...result, status: 'refused', message: 'Use uma chave restrita do Stripe (começa com rk_live_), só com leitura.' }
  }
  try {
    const balance = await getJson('https://api.stripe.com/v1/balance', account.key, request)
    if (balance.denied) return { ...result, status: 'unauthorized', message: DENIED }
    result.available = {}
    result.pending = {}
    for (const field of ['available', 'pending'] as const) {
      const rows = balance.body[field]
      if (Array.isArray(rows)) for (const row of rows) {
        if (Number.isSafeInteger(row?.amount)) add(result[field]!, row.currency, row.amount)
      }
    }
    const since = Math.floor(monthStart(now).getTime() / 1000)
    let after = ''
    for (let page = 0; page < MAX_PAGES; page++) {
      const list = await getJson(
        'https://api.stripe.com/v1/charges?limit=100&created[gte]=' + since + (after ? '&starting_after=' + encodeURIComponent(after) : ''),
        account.key, request,
      )
      if (list.denied) return { ...result, status: 'unauthorized', message: DENIED }
      const rows = Array.isArray(list.body.data) ? list.body.data : []
      for (const row of rows) {
        if (row?.status !== 'succeeded' || !Number.isSafeInteger(row.amount)) continue
        const refunded = Number.isSafeInteger(row.amount_refunded) ? row.amount_refunded : 0
        add(result.monthGross, row.currency, row.amount - refunded)
        result.monthCount++
      }
      if (list.body.has_more !== true || !rows.length) break
      after = String(rows[rows.length - 1]?.id ?? '')
      if (!after) break
      if (page === MAX_PAGES - 1) result.truncated = true
    }
    return result
  } catch {
    return { ...result, status: 'unavailable', message: DOWN }
  }
}

export async function readMercadoPago(
  account: { id: string; label: string; key: string }, request: typeof fetch = fetch, now = new Date(),
): Promise<PaymentAccount> {
  const result = base({ ...account, provider: 'mercadopago' }, now)
  result.monthNet = {}
  try {
    const query = 'status=approved&range=date_approved&sort=date_approved&criteria=desc&limit=100' +
      '&begin_date=' + encodeURIComponent(monthStart(now).toISOString()) + '&end_date=' + encodeURIComponent(now.toISOString())
    for (let page = 0; page < MAX_PAGES; page++) {
      const list = await getJson('https://api.mercadopago.com/v1/payments/search?' + query + '&offset=' + page * 100, account.key, request)
      if (list.denied) return { ...result, status: 'unauthorized', message: DENIED }
      const rows = Array.isArray(list.body.results) ? list.body.results : []
      for (const row of rows) {
        if (row?.status !== 'approved' || !Number.isFinite(row.transaction_amount)) continue
        const refunded = Number.isFinite(row.transaction_amount_refunded) ? row.transaction_amount_refunded : 0
        add(result.monthGross, row.currency_id, Math.round((row.transaction_amount - refunded) * 100))
        const net = row.transaction_details?.net_received_amount
        if (Number.isFinite(net)) add(result.monthNet!, row.currency_id, Math.round(net * 100))
        result.monthCount++
      }
      const total = Number((list.body.paging as { total?: unknown } | undefined)?.total)
      if (rows.length < 100 || (Number.isFinite(total) && (page + 1) * 100 >= total)) break
      if (page === MAX_PAGES - 1) result.truncated = true
    }
    return result
  } catch {
    return { ...result, status: 'unavailable', message: DOWN }
  }
}

export async function readPaymentAccounts(
  env: Record<string, string | undefined>, request: typeof fetch = fetch, now = new Date(),
): Promise<PaymentAccount[]> {
  const online = await Promise.all(configuredAccounts(env).map(account =>
    account.provider === 'stripe' ? readStripe(account, request, now) : readMercadoPago(account, request, now)))
  const banks = BANK_ACCOUNTS.map(bank => ({
    ...base({ ...bank, provider: 'bank' as const }, now), status: 'manual' as const,
    message: 'Sem leitura automática. O saldo e o extrato continuam no aplicativo do Sicredi.',
  }))
  return [...online, ...banks]
}
