import { createHash } from 'node:crypto'
import { matchesSecret } from '@/lib/auth/internal'
import { blank, connectorSync } from '@/lib/commercial/faro-number.mjs'
import { productStore } from '@/lib/commercial/store'
import { json } from '@/lib/commercial/views'

export const dynamic = 'force-dynamic'
const KEY = 'whatsapp/state'

// O conector que roda ao lado do WA-AKG chama aqui a cada volta: conta o que viu e fez,
// e recebe o que fazer agora (conectar um número, mandar uma mensagem, vigiar respostas).
export async function POST(request: Request) {
  const token = /^Bearer ([A-Za-z0-9+/=_-]{43,64})$/.exec(request.headers.get('authorization') ?? '')?.[1]
  const expected = process.env.MF_FARO_WA_DIGEST
  if (!expected) return json({ error: 'Conector do Faro ainda não configurado.' }, 503)
  if (!token || !matchesSecret(createHash('sha256').update(token).digest('hex'), expected)) return json({ error: 'Chave inválida.' }, 401)
  const raw = await request.text()
  if (Buffer.byteLength(raw) > 300_000) return json({ error: 'Relato grande demais.' }, 413)
  let report: unknown
  try { report = JSON.parse(raw) } catch { return json({ error: 'Dados inválidos.' }, 400) }
  try {
    const store = await productStore('faro')
    for (let attempt = 0; attempt < 5; attempt++) {
      const record = await store.get(KEY)
      const state = record?.json() ?? blank()
      const orders = connectorSync(state, report, Date.now())
      const saved = await store.put(KEY, JSON.stringify(state), { onlyIf: { etagMatches: record?.etag ?? '0' } })
      if (saved) return json(orders)
    }
    // Sem gravar, nenhuma ordem sai: uma mensagem só pode ser enviada depois de registrada.
    return json({ error: 'Registro ocupado.' }, 409)
  } catch { return json({ error: 'Não foi possível registrar.' }, 503) }
}
