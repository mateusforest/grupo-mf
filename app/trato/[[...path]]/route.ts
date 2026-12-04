import type { NextRequest } from 'next/server'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { productStore } from '@/lib/commercial/store'
import { sellerId, sellerLogin, signOut } from '@/lib/commercial/seller'
import { html, json, privateHeaders, readView } from '@/lib/commercial/views'
import { serve } from '@/lib/commercial/trato-service.mjs'

export const dynamic = 'force-dynamic'

// A página carrega as mesmas regras que o servidor usa: uma fonte só (lib/commercial/trato-core.mjs).
async function rules() {
  const source = await readFile(path.join(process.cwd(), 'lib/commercial/trato-core.mjs'), 'utf8')
  return new Response(source, { headers: { ...privateHeaders, 'Content-Type': 'text/javascript; charset=utf-8' } })
}

async function trato(request: NextRequest) {
  const pathname = new URL(request.url).pathname
  try {
    if (pathname === '/trato/regras.mjs' && request.method === 'GET') return await rules()
    if (pathname === '/trato/entrar') return await sellerLogin(request)
    if (pathname === '/trato/sair' && request.method === 'POST') return signOut(request)
    if (request.method === 'GET' && (pathname === '/trato' || /^\/trato\/convite\/[a-f0-9-]{72}$/.test(pathname))) return html(await readView('trato'))
    const guest = /^\/trato\/api\/convite\/[a-f0-9-]{72}$/.test(pathname)
    if (!guest && pathname !== '/trato/api/painel') return json({error:'Rota indisponível.'},404)
    // No convite, saber quem está logado serve só para barrar quem propôs de responder.
    const viewer = sellerId(request)
    const user = guest ? null : viewer
    if (!guest && !user) return json({error:'Entre na sua conta.'},401)
    return await serve(request,await productStore('trato'),user,'',viewer ?? '')
  } catch { return json({error:'Não foi possível acessar o Trato.'},503) }
}
export { trato as GET, trato as POST }
