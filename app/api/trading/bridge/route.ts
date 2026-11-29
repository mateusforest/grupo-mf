import { createHash } from 'node:crypto'
import { matchesSecret } from '@/lib/auth/internal'
import { connection } from '@/lib/trading/bridge'

export async function POST(request: Request) {
  const token = /^Bearer ([A-Za-z0-9+/=]{44})$/.exec(request.headers.get('authorization') ?? '')?.[1]
  const digest = JSON.parse(process.env.MF_LOCAL_REPORT_DIGESTS ?? '{}')['central-de-trading']
  if (!token || !matchesSecret(createHash('sha256').update(token).digest('hex'), digest)) return new Response(null, { status: 401 })
  return Response.json(connection(), { headers: { 'Cache-Control': 'private, no-store' } })
}
