import { isSameOrigin } from '@/lib/auth/internal'
import { captureEmeSelect } from '@/lib/central/capture'

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ ok: false }, { status: 403 })
  if (!request.headers.get('content-type')?.includes('application/json')) {
    return Response.json({ ok: false }, { status: 415 })
  }
  try {
    const raw = await request.text()
    if (raw.length > 2_500) return Response.json({ ok: false }, { status: 413 })
    const payload = JSON.parse(raw)
    const result = await captureEmeSelect(payload)
    return Response.json({ ok: result === 'saved' }, {
      status: result === 'saved' ? 201 : result === 'invalid' ? 400 : 503,
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch (error) {
    return Response.json({ ok: false }, { status: error instanceof SyntaxError ? 400 : 503 })
  }
}
