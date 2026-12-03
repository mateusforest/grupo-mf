import { createHash } from 'node:crypto'
import { matchesSecret } from '@/lib/auth/internal'
import { cleanBatch, queueAdd } from '@/lib/commercial/faro-intake.mjs'
import { productStore } from '@/lib/commercial/store'
import { json } from '@/lib/commercial/views'

export const dynamic = 'force-dynamic'
const QUEUE_KEY = 'intake/queue'

// Recebe contatos do Editor MF e guarda numa fila cifrada. O Faro absorve a
// fila quando o dono abre a mesa (ver /api/faro/workspace).
export async function POST(request: Request) {
  const token = /^Bearer ([A-Za-z0-9+/=_-]{43,64})$/.exec(request.headers.get('authorization') ?? '')?.[1]
  const expected = process.env.MF_FARO_INTAKE_DIGEST
  if (!expected) return json({ error: 'Entrada do Faro ainda não configurada.' }, 503)
  if (!token || !matchesSecret(createHash('sha256').update(token).digest('hex'), expected)) return json({ error: 'Chave inválida.' }, 401)
  const raw = await request.text()
  if (Buffer.byteLength(raw) > 400_000) return json({ error: 'Lote grande demais.' }, 413)
  let body: unknown
  try { body = JSON.parse(raw) } catch { return json({ error: 'Dados inválidos.' }, 400) }
  const batch = cleanBatch(body)
  if (!batch) return json({ error: 'Confira o nome da empresa e os contatos do lote.' }, 400)
  try {
    const store = await productStore('faro')
    // Dois envios ao mesmo tempo: o segundo relê a fila e tenta de novo.
    for (let attempt = 0; attempt < 3; attempt++) {
      const record = await store.get(QUEUE_KEY)
      const result = queueAdd(record?.json() ?? { items: [] }, batch)
      if (!result.added) return json({ company: batch.company, added: 0, skipped: result.skipped })
      const saved = await store.put(QUEUE_KEY, JSON.stringify(result.queue), { onlyIf: { etagMatches: record?.etag ?? '0' } })
      if (saved) return json({ company: batch.company, added: result.added, skipped: result.skipped }, 201)
    }
    return json({ error: 'A fila está ocupada. Envie de novo.' }, 409)
  } catch { return json({ error: 'Não foi possível guardar os contatos.' }, 503) }
}
