import { getAuthenticatedUser } from '@/lib/auth/session'
import { isCompanyOwnerId } from '@/lib/company/owner'
import { createSupabaseAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

export async function GET() {
  const headers = { 'Cache-Control': 'private, no-store' }
  try {
    const user = await getAuthenticatedUser({ throwOnUnavailable: true })
    if (!user) return new Response(null, { status: 401, headers })
    if (!isCompanyOwnerId(user.id)) return new Response(null, { status: 404, headers })
    const { data, error } = await createSupabaseAdminClient().storage
      .from('mf-personal-goals').download('assets/m3-cs.webp')
    if (error) throw error
    return new Response(data, { headers: { ...headers, 'Content-Type': 'image/webp' } })
  } catch {
    return new Response(null, { status: 503, headers })
  }
}
