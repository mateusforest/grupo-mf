import { getAuthenticatedUser } from '@/lib/auth/session'
import { html, readView } from '@/lib/commercial/views'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  if (!await getAuthenticatedUser()) return Response.redirect(new URL('/login?redirectTo=%2Ffaro',request.url), 303)
  return html(await readView('faro'))
}
