import { getAuthenticatedUser } from '@/lib/auth/session'
import { isSameOrigin } from '@/lib/auth/internal'
import { randomUUID } from 'node:crypto'
import { blank, validState } from '@/lib/commercial/faro-data.mjs'
import { mergeQueue } from '@/lib/commercial/faro-intake.mjs'
import { backupDay, needsSnapshot, slotKey, snapshot } from '@/lib/commercial/faro-backup.mjs'
import { canUseCommercialCenter } from '@/lib/company/owner'
import { productStore, type ProductStore } from '@/lib/commercial/store'
import { json } from '@/lib/commercial/views'

export const dynamic = 'force-dynamic'

const QUEUE_KEY = 'intake/queue'

// Contatos enviados pelo Editor MF esperam numa fila. Ao abrir o Faro, entram na
// caixa de interessados. Se algo falhar, a mesa abre como estava e a fila fica.
async function absorbQueue(store: ProductStore, key: string, current: { version: string, data: unknown }) {
  const queue = await store.get(QUEUE_KEY)
  const pending = queue?.json()
  if (!queue || !pending?.items?.length) return null
  const result = mergeQueue(current.data, pending, { now: new Date().toISOString(), uid: randomUUID })
  if (!validState(result.data)) return null
  let version = current.version
  if (result.added) {
    const saved = await store.put(key, JSON.stringify(result.data), { onlyIf: { etagMatches: current.version } })
    if (!saved) return null
    version = saved.etag
  }
  // Se chegou lote novo no meio do caminho, esta gravação falha e a fila fica inteira:
  // na próxima abertura, o que já entrou é reconhecido como repetido.
  await store.put(QUEUE_KEY, JSON.stringify(result.left), { onlyIf: { etagMatches: queue.etag } })
  return { version, data: result.added ? result.data : current.data }
}

// Antes da primeira gravação do dia, guarda a carteira como estava (7 dias, uma vaga
// por dia da semana). Se a cópia falhar, a gravação segue: perder o trabalho de
// agora seria pior do que ficar sem a cópia de hoje.
async function keepDailyCopy(store: ProductStore, userId: string, key: string) {
  const { date, slot } = backupDay(new Date().toISOString())
  const slotName = slotKey(userId, slot)
  const existing = await store.get(slotName)
  if (!needsSnapshot(existing?.json(), date)) return
  const current = await store.get(key)
  if (!current) return
  await store.put(slotName, JSON.stringify(snapshot(current.json(), date, new Date().toISOString())),
    { onlyIf: { etagMatches: existing?.etag ?? '0' } })
}

async function workspace(request: Request) {
  try {
    const user = await getAuthenticatedUser({ throwOnUnavailable: true })
    if (!user) return json({ mode: 'mf', error: 'Entre para acessar suas empresas.' },401)
    const key = 'workspace/' + user.id
    const store = await productStore('faro')
    if (request.method === 'GET') {
      const record = await store.get(key)
      const current = { version: record?.etag ?? '0', data: record?.json() ?? blank() }
      const merged = canUseCommercialCenter(user.id) ? await absorbQueue(store, key, current).catch(() => null) : null
      return json({ mode: 'mf', owner: canUseCommercialCenter(user.id), ...(merged ?? current) })
    }
    if (!isSameOrigin(request)) return json({ error: 'Origem inválida.' },403)
    const raw = await request.text()
    if (Buffer.byteLength(raw) > 1500000) return json({ error: 'Limite de armazenamento atingido.' },413)
    let body
    try { body = JSON.parse(raw) } catch { return json({ error: 'Dados inválidos.' },400) }
    if (!body || !validState(body.data) || typeof body.version !== 'string' || !/^(0|[1-9]\d{0,14})$/.test(body.version))
      return json({ error: 'Confira os dados da carteira.' },400)
    await keepDailyCopy(store, user.id, key).catch(() => null)
    const saved = await store.put(key,JSON.stringify(body.data),{ onlyIf: { etagMatches: body.version } })
    return saved ? json({ version: saved.etag }) : json({ error: 'Outra janela atualizou a carteira. Reabra a ficha.' },409)
  } catch { return json({ error: 'Não foi possível acessar a carteira.' },503) }
}

export { workspace as GET, workspace as PUT }
