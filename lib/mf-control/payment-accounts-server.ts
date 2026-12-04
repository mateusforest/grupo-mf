import 'server-only'
import { unstable_cache } from 'next/cache'
import { readPaymentAccounts } from '@/lib/mf-control/payment-accounts'

// Uma consulta a cada 15 minutos: a tela abre rápido e as contas não são consultadas a cada clique.
// Só os totais ficam guardados; as chaves nunca saem do servidor.
export const getPaymentAccounts = unstable_cache(
  () => readPaymentAccounts(process.env),
  ['mf-payment-accounts-v1'],
  { revalidate: 900 },
)
