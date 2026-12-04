import { getAuthenticatedUser } from '@/lib/auth/session'
import { isSameOrigin } from '@/lib/auth/internal'
import { blank, ownerAction, ownerView } from '@/lib/commercial/faro-number.mjs'
import { canUseCommercialCenter } from '@/lib/company/owner'
import { productStore } from '@/lib/commercial/store'
import { json } from '@/lib/commercial/views'

export const dynamic = 'force-dynamic'
const KEY = 'whatsapp/state'

// Número de WhatsApp de cada empresa do Faro. Só a conta do dono e a da central usam:
// é o número do grupo que fala, não o de um cliente.
async function handle(request: Request) {
  try {
    const user = await getAuthenticatedUser({ throwOnUnavailable: true })
    if (!user) return json({ error: 'Entre para acessar o Faro.' }, 401)
    if (!canUseCommercialCenter(user.id)) return json({ error: 'Número disponível só para a conta do grupo.' }, 403)
    const store = await productStore('faro')
    if (request.method === 'GET') {
      const company = new URL(request.url).searchParams.get('company') ?? ''
      const record = await store.get(KEY)
      return json(ownerView(record?.json() ?? blank(), company, Date.now()))
    }
    if (!isSameOrigin(request)) return json({ error: 'Origem inválida.' }, 403)
    const raw = await request.text()
    if (Buffer.byteLength(raw) > 400_000) return json({ error: 'Pedido grande demais.' }, 413)
    let body: { company?: string }
    try { body = JSON.parse(raw) } catch { return json({ error: 'Dados inválidos.' }, 400) }
    // O conector grava no mesmo registro a cada volta: se ele passar na frente, relê e tenta de novo.
    for (let attempt = 0; attempt < 5; attempt++) {
      const record = await store.get(KEY)
      const state = record?.json() ?? blank()
      const result = ownerAction(state, body, Date.now())
      const saved = await store.put(KEY, JSON.stringify(state), { onlyIf: { etagMatches: record?.etag ?? '0' } })
      if (saved) return json({ ...result, view: ownerView(state, body.company ?? '', Date.now()) })
    }
    return json({ error: 'O número está ocupado. Tente de novo.' }, 409)
  } catch (error) {
    if ((error as { expected?: boolean })?.expected) return json({ error: (error as Error).message }, 400)
    return json({ error: 'Não foi possível acessar o número.' }, 503)
  }
}

export { handle as GET, handle as POST }
