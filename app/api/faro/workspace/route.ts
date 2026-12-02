import { getAuthenticatedUser } from '@/lib/auth/session'
import { isSameOrigin } from '@/lib/auth/internal'
import { blank, validState } from '@/lib/commercial/faro-data.mjs'
import { productStore } from '@/lib/commercial/store'
import { json } from '@/lib/commercial/views'

export const dynamic = 'force-dynamic'

async function workspace(request: Request) {
  try {
    const user = await getAuthenticatedUser({ throwOnUnavailable: true })
    if (!user) return json({ mode: 'mf', error: 'Entre para acessar suas empresas.' },401)
    const key = 'workspace/' + user.id
    const store = await productStore('faro')
    if (request.method === 'GET') {
      const record = await store.get(key)
      return json({ mode: 'mf', version: record?.etag ?? '0', data: record?.json() ?? blank() })
    }
    if (!isSameOrigin(request)) return json({ error: 'Origem inválida.' },403)
    const raw = await request.text()
    if (Buffer.byteLength(raw) > 1500000) return json({ error: 'Limite de armazenamento atingido.' },413)
    let body
    try { body = JSON.parse(raw) } catch { return json({ error: 'Dados inválidos.' },400) }
    if (!body || !validState(body.data) || typeof body.version !== 'string' || !/^(0|[1-9]\d{0,14})$/.test(body.version))
      return json({ error: 'Confira os dados da carteira.' },400)
    const saved = await store.put(key,JSON.stringify(body.data),{ onlyIf: { etagMatches: body.version } })
    return saved ? json({ version: saved.etag }) : json({ error: 'Outra janela atualizou a carteira. Reabra a ficha.' },409)
  } catch { return json({ error: 'Não foi possível acessar a carteira.' },503) }
}

export { workspace as GET, workspace as PUT }
