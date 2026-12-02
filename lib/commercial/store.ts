import 'server-only'
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { createSupabaseAdminClient } from '@/lib/supabase/admin'
import { requireEnvValue } from '@/lib/env'

type Product = 'faro' | 'trato'
type Envelope = { iv: string, tag: string, content: string, revision: number }

// These records share the existing MF payload schema. Bind each ciphertext to
// its record and revision so records cannot be substituted between workspaces.
function encryptionKey() {
  const key = requireEnvValue('MF_WORKSPACE_DATA_KEY')
  if (!/^[a-f0-9]{64}$/.test(key)) throw Error('Invalid workspace key')
  return Buffer.from(key, 'hex')
}

export async function productStore(product: Product) {
  const db = createSupabaseAdminClient()
  const { data, error } = await db.from('mf_products').select('id').eq('slug', product).single()
  if (error) throw error
  const productId = String(data.id)
  const rows = () => db.from('mf_product_payloads')
  const type = 'private_workspace'
  function idFor(key: string) {
    const hex = createHash('sha256').update(productId + '/' + key).digest('hex').slice(0,32)
    return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-')
  }
  return {
    async get(key: string) {
      const id = idFor(key)
      const row = await rows().select('payload').eq('id', id).eq('product_id', productId).eq('status', type).maybeSingle()
      if (row.error) throw row.error
      if (!row.data) return null
      const p = row.data.payload as Envelope
      const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(p.iv,'hex'))
      decipher.setAAD(Buffer.from(id + '/' + p.revision))
      decipher.setAuthTag(Buffer.from(p.tag,'hex'))
      const json = Buffer.concat([decipher.update(Buffer.from(p.content,'base64')),decipher.final()]).toString('utf8')
      return { etag: String(p.revision), json: () => JSON.parse(json) }
    },
    async put(key: string, json: string, { onlyIf }: { onlyIf: { etagMatches?: string, etagDoesNotMatch?: string } }) {
      const id = idFor(key)
      const previous = onlyIf.etagMatches ?? '0'
      const revision = Number(previous) + 1
      if (!Number.isSafeInteger(revision) || revision < 1) throw Error('Invalid revision')
      const iv = randomBytes(12)
      const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv)
      cipher.setAAD(Buffer.from(id + '/' + revision))
      const content = Buffer.concat([cipher.update(json,'utf8'),cipher.final()]).toString('base64')
      const payload = { revision, iv: iv.toString('hex'), content, tag: cipher.getAuthTag().toString('hex') }
      const result = previous === '0'
        ? await rows().insert({ id, product_id: productId, status: type, payload }).select('id').maybeSingle()
        : await rows().update({ payload }).eq('id', id).eq('product_id', productId).eq('status', type)
            .eq('payload->>revision',previous).select('id').maybeSingle()
      if (result.error?.code === '23505') return null
      if (result.error) throw result.error
      return result.data ? { etag: String(revision) } : null
    }
  }
}
export type ProductStore = Awaited<ReturnType<typeof productStore>>
