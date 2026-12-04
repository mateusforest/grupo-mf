import type { NextRequest } from 'next/server'
import { productStore } from '@/lib/commercial/store'
import { sellerId, sellerLogin, signOut } from '@/lib/commercial/seller'
import { html, json, readView } from '@/lib/commercial/views'
import { serve } from '@/lib/commercial/trato-service.mjs'

export const dynamic = 'force-dynamic'

async function trato(request: NextRequest) {
  const path = new URL(request.url).pathname
  try {
    if (path === '/trato/entrar') return await sellerLogin(request)
    if (path === '/trato/sair' && request.method === 'POST') return signOut(request)
    if (request.method === 'GET' && (path === '/trato' || /^\/trato\/convite\/[a-f0-9-]{72}$/.test(path))) return html(await readView('trato'))
    const guest = /^\/trato\/api\/convite\/[a-f0-9-]{72}$/.test(path)
    if (!guest && path !== '/trato/api/painel') return json({error:'Rota indisponível.'},404)
    // No convite, saber quem está logado serve só para barrar quem propôs de responder.
    const viewer = sellerId(request)
    const user = guest ? null : viewer
    if (!guest && !user) return json({error:'Entre na sua conta.'},401)
    return await serve(request,await productStore('trato'),user,'',viewer ?? '')
  } catch { return json({error:'Não foi possível acessar o Trato.'},503) }
}
export { trato as GET, trato as POST }
