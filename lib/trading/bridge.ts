import 'server-only'
import { createHmac, randomUUID } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import { createClient } from '@supabase/supabase-js'
import { getSupabasePublicConfig } from '@/lib/supabase/config'
import { requireEnvValue } from '@/lib/env'
import { seal, unseal } from './bridge-wire.mjs'

export function connection() {
  const config = getSupabasePublicConfig()
  if (!config) throw new Error('Configuração indisponível')
  const derive = (purpose: string) => createHmac('sha256', requireEnvValue('SUPABASE_SERVICE_ROLE_KEY'))
    .update('mf-trading-v1/' + purpose).digest('hex')
  return { ...config, topic: 'desk-' + derive('topic'), key: derive('payload') }
}

export async function stationCall(method: string, path: string, body?: unknown) {
  const config = connection()
  const db = createClient(config.url, config.anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const channel = db.channel(config.topic, { config: { broadcast: { ack: true } } })
  const id = randomUUID()
  const chunks = new Map<number, Buffer>()
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await new Promise<{ status: number; text: string }>((resolve, reject) => {
      timer = setTimeout(() => reject(new Error('Tempo de resposta da estação excedido')), 25000)
      channel.on('broadcast', { event: 'answer' }, ({ payload: p }) => {
        if (p?.id !== id || !Number.isInteger(p.i) || !Number.isInteger(p.n) ||
            p.n < 1 || p.n > 70 || p.i < 0 || p.i >= p.n || typeof p.box !== 'string' || p.box.length > 100000) return
        try {
          chunks.set(p.i, unseal(config.key, [id, p.i, p.n].join('/'), p.box))
          if (chunks.size === p.n) {
            const data = Buffer.concat(Array.from({length:p.n}, (_, i) => chunks.get(i)!))
            resolve(JSON.parse(gunzipSync(data, { maxOutputLength: 8000000 }).toString()))
          }
        } catch { reject(new Error('Resposta inválida')) }
      }).subscribe(async status => {
        if (status === 'SUBSCRIBED') {
          const box = seal(config.key, id, Buffer.from(JSON.stringify({ method, path, body, expires: Date.now() + 25000 })))
          try {
            if (await channel.send({ type: 'broadcast', event: 'request', payload: { id, box } }) !== 'ok') throw new Error()
          } catch { reject(new Error('Falha no envio à estação')) }
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') reject(new Error('Canal indisponível'))
      })
    })
  } finally {
    clearTimeout(timer)
    await db.removeChannel(channel)
    db.realtime.disconnect()
  }
}
