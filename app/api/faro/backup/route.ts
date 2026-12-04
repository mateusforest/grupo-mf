import { getAuthenticatedUser } from '@/lib/auth/session'
import { blank } from '@/lib/commercial/faro-data.mjs'
import { BACKUP_SLOTS, backupDay, backupFile, backupName, slotKey, summarize } from '@/lib/commercial/faro-backup.mjs'
import { productStore } from '@/lib/commercial/store'
import { json, privateHeaders } from '@/lib/commercial/views'

export const dynamic = 'force-dynamic'

// GET            → lista as cópias diárias guardadas (até 7).
// GET ?baixar=atual        → arquivo com a carteira de agora.
// GET ?baixar=AAAA-MM-DD   → arquivo com a cópia daquele dia.
export async function GET(request: Request) {
  try {
    const user = await getAuthenticatedUser({ throwOnUnavailable: true })
    if (!user) return json({ error: 'Entre para acessar suas empresas.' }, 401)
    const store = await productStore('faro')
    const wanted = new URL(request.url).searchParams.get('baixar')
    const now = new Date().toISOString()
    if (wanted === 'atual') {
      const record = await store.get('workspace/' + user.id)
      return download(backupFile(record?.json() ?? blank(), now), backupName(backupDay(now).date))
    }
    if (wanted !== null && !/^\d{4}-\d{2}-\d{2}$/.test(wanted)) return json({ error: 'Data inválida.' }, 400)
    const copies = []
    for (let slot = 0; slot < BACKUP_SLOTS; slot++) {
      const entry = (await store.get(slotKey(user.id, slot)))?.json()
      if (!entry?.date) continue
      if (wanted && entry.date === wanted) return download(backupFile(entry.data, entry.created, entry.date), backupName(entry.date))
      copies.push(summarize(entry))
    }
    if (wanted) return json({ error: 'Não há cópia deste dia.' }, 404)
    copies.sort((a, b) => b.date.localeCompare(a.date))
    return json({ copies })
  } catch {
    return json({ error: 'Não foi possível acessar as cópias.' }, 503)
  }
}

function download(file: unknown, name: string) {
  return new Response(JSON.stringify(file, null, 1), { headers: {
    ...privateHeaders,
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Disposition': 'attachment; filename="' + name + '"',
  } })
}
