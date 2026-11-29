import { getAuthenticatedUser } from '@/lib/auth/session'
import { canUseCommercialCenter } from '@/lib/company/owner'
import { ventraMaterial } from '@/lib/company/director'

export const maxDuration = 45
export async function GET() {
  const user = await getAuthenticatedUser()
  const headers = { 'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff', Vary:'Cookie' }
  if (!canUseCommercialCenter(user?.id)) return new Response(null,{status:403,headers})
  try { return new Response(await ventraMaterial(),{headers:{...headers,'Content-Type':'image/png'}}) }
  catch { return new Response('Não foi possível abrir a simulação. Confira se a estação está conectada.',{status:503,headers}) }
}
