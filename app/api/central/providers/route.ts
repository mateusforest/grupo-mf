import { isSameOrigin } from '@/lib/auth/internal'
import { getAuthenticatedUser } from '@/lib/auth/session'
import { isCompanyOwnerId } from '@/lib/company/owner'
import {
  generateProviderDraft, listProviders, ProviderError,
  removeProviderKey, verifyDirectProvider, writeProviderKey,
} from '@/lib/central/providers'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 60

function json(value: unknown, status = 200) {
  return Response.json(value, { status, headers: { 'Cache-Control': 'private, no-store', Vary: 'Cookie' } })
}
function handleError(error: unknown) {
  if (error instanceof ProviderError) return json({ error: error.message }, error.status)
  return json({ error: 'Não foi possível acessar a configuração de IA da central.' }, 503)
}
async function owner() {
  const user = await getAuthenticatedUser({ throwOnUnavailable: true })
  if (!user) throw new ProviderError(401, 'Entre no portal para acessar a central.')
  if (!isCompanyOwnerId(user.id)) throw new ProviderError(403, 'Acesso reservado ao titular.')
  return user.id
}
export async function GET() {
  try {
    const id = await owner()
    return json({ providers: await listProviders(id, false, ['anthropic', 'openai']) })
  } catch (error) { return handleError(error) }
}
export async function POST(request: Request) {
  try {
    const id = await owner()
    if (!isSameOrigin(request)) throw new ProviderError(403, 'Origem inválida.')
    const raw = await request.text()
    if (raw.length > 12000) throw new ProviderError(413, 'O pedido é muito extenso.')
    let body
    try { body = JSON.parse(raw) } catch { throw new ProviderError(400, 'Pedido inválido.') }
    if (body?.provider !== 'anthropic' && body?.provider !== 'openai') throw new ProviderError(400, 'Escolha Anthropic ou OpenAI.')
    if (body.action === 'draft') return json(await generateProviderDraft(id, body.provider, null, body))
    if (body.action === 'verify') {
      const check = await verifyDirectProvider(id, body.provider)
      return json({ ...check, providers: await listProviders(id, false, ['anthropic', 'openai']) })
    }
    if (body.action === 'save') {
      if (new URL(request.url).protocol !== 'https:') throw new ProviderError(400, 'Abra o portal em HTTPS para salvar a chave.')
      await writeProviderKey(id, body.provider, body.key)
    } else if (body.action === 'remove') {
      await removeProviderKey(id, body.provider)
    } else throw new ProviderError(400, 'Ação inválida.')
    return json({ providers: await listProviders(id, false, ['anthropic', 'openai']) })
  } catch (error) { return handleError(error) }
}
