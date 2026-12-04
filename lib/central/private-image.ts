import 'server-only'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { getAuthenticatedUser } from '@/lib/auth/session'
import { canUseCommercialCenter } from '@/lib/company/owner'
import { createSupabaseAdminClient } from '@/lib/supabase/admin'

export async function privateImage(asset: 'm3-cs' | 'project-visual') {
  const headers = { 'Cache-Control': 'private, no-store', Vary: 'Cookie' }
  try {
    const user = await getAuthenticatedUser({ throwOnUnavailable: true })
    if (!user) return new Response(null, { status: 401, headers })
    if (!canUseCommercialCenter(user.id)) return new Response(null, { status: 404, headers })
    if (asset === 'm3-cs') {
      const photo = await readFile(join(process.cwd(), 'lib/central/assets/m3-cs-frontal.webp'))
      return new Response(new Uint8Array(photo), { headers: { ...headers, 'Content-Type': 'image/webp' } })
    }
    const { data, error } = await createSupabaseAdminClient().storage
      .from('mf-personal-goals').download(`assets/${asset}.webp`)
    if (error) throw error
    return new Response(data, { headers: { ...headers, 'Content-Type': 'image/webp' } })
  } catch {
    return new Response(null, { status: 503, headers })
  }
}
