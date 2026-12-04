import 'server-only'
import { createHash, createHmac, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { NextRequest, NextResponse } from 'next/server'
import { getEnvValue, requireEnvValue } from '@/lib/env'
import { isSameOrigin } from '@/lib/auth/internal'
import { html, json, privateHeaders } from './views'
import { productStore, type ProductStore } from './store'
import { inviteAllowed } from './trato-invite.mjs'

const derive = promisify(scrypt)
const cookie = 'trato_session'
const week = 7 * 24 * 60 * 60
const digest = (s: string) => createHash('sha256').update(s).digest('hex')
const cookieOptions = { httpOnly: true, path: '/trato', sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production' }
function sign(token: string) {
  return createHmac('sha256',requireEnvValue('MF_WORKSPACE_DATA_KEY')).update('trato-session/v1/' + token).digest('hex')
}
export function sellerId(request: NextRequest) {
  const [id, expiry, signature, extra] = (request.cookies.get(cookie)?.value ?? '').split('.')
  if (extra !== undefined || !/^[a-f0-9-]{36}$/.test(id) || !/^\d{10,11}$/.test(expiry) ||
      !/^[a-f0-9]{64}$/.test(signature) || Number(expiry) <= Date.now()/1000) return null
  return timingSafeEqual(Buffer.from(signature,'hex'),Buffer.from(sign(id+'.'+expiry),'hex')) ? id : null
}
export function signOut(request: NextRequest) {
  if (!isSameOrigin(request)) return json({error:'Origem inválida.'},403)
  const response = NextResponse.json({ok:true},{headers:privateHeaders})
  response.cookies.set(cookie,'',{...cookieOptions,maxAge:0})
  return response
}
function loginForm(message = '', status = 200) {
  return html(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Área do vendedor · Trato</title><style>*{box-sizing:border-box}body{margin:0;background:#f5f4f0;color:#282941;font:16px/1.5 system-ui}main{max-width:440px;margin:clamp(48px,12vh,120px) auto;padding:28px}a{color:#464275}.brand{font-size:24px;font-weight:750;text-decoration:none}h1{font-size:32px;letter-spacing:-.05em;margin:36px 0 20px}label{display:grid;gap:6px;margin:16px 0}input,button{font:inherit;padding:11px 14px;border-radius:8px;border:1px solid #84849a}button{background:#343251;color:white;cursor:pointer}button+button{background:white;color:#343251;margin-left:6px}small{display:block;margin-top:18px}p[role]{color:#822731}</style><main><a class="brand" href="/trato">trato</a><h1>Área do vendedor</h1>${message ? '<p role="alert">'+message+'</p>' : ''}<form method="post"><label>E-mail<input type="email" name="email" autocomplete="username" maxlength="240" required></label><label>Senha<input type="password" name="password" maxlength="256" required></label><label>Código de convite (só para criar conta)<input type="text" name="invite" autocomplete="off" maxlength="120"></label><button name="action" value="login">Entrar</button><button name="action" value="register">Criar conta</button></form><small>Criar conta é só por convite: informe o código que você recebeu e use pelo menos 12 caracteres na senha.</small></main></html>`,status)
}

// Count attempts across function instances, with conditional writes on contention.
async function allowAttempt(store: ProductStore, peer: string) {
  const key = 'login-limit/' + digest(peer)
  const now = Date.now()
  for (let i=0;i<5;i++) {
    const prior = await store.get(key)
    const entry = prior?.json()
    const active = entry && entry.until > now
    if (active && entry.count >= 25) return false
    const next = { until: active ? entry.until : now + 600000, count: active ? entry.count+1 : 1 }
    if (await store.put(key, JSON.stringify(next), { onlyIf: { etagMatches: prior?.etag ?? '0' } })) return true
  }
  return false
}
export async function sellerLogin(request: NextRequest) {
  if (request.method === 'GET') return loginForm()
  if (!isSameOrigin(request)) return json({error:'Origem inválida.'},403)
  const raw = await request.text()
  if (Buffer.byteLength(raw)>4000) return loginForm('Formulário muito longo.',413)
  const form = new URLSearchParams(raw)
  const email = (form.get('email') ?? '').trim().toLowerCase(), password = form.get('password') ?? ''
  const action = form.get('action')
  if (!['login','register'].includes(action ?? '') || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length>240 ||
      !password || password.length>256 || (action==='register' && password.length<12)) return loginForm('Confira o e-mail e a senha.',400)
  const store = await productStore('trato')
  const peer = request.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim() ?? 'local'
  if (!await allowAttempt(store,peer)) return loginForm('Muitas tentativas. Tente novamente em dez minutos.',429)
  if (action==='register' && !inviteAllowed(form.get('invite') ?? '', getEnvValue('MF_TRATO_INVITE_DIGEST')))
    return loginForm('Criar conta é só por convite. Confira o código que você recebeu.',403)
  const key = 'seller/' + digest(email)
  const existing = (await store.get(key))?.json()
  const salt = action==='register' ? randomBytes(16).toString('hex') : existing?.salt ?? 'trato-empty'
  const hash = await derive(password,salt,64) as Buffer
  let id: string
  if (action==='register') {
    id = randomUUID()
    if (existing || !await store.put(key, JSON.stringify({ id, salt, hash: hash.toString('hex') }),{onlyIf:{etagDoesNotMatch:'*'}}))
      return loginForm('Confira os dados da conta.',401)
  } else {
    if (!existing || !timingSafeEqual(hash,Buffer.from(existing.hash,'hex'))) return loginForm('Confira os dados da conta.',401)
    id = existing.id
  }
  const token = id + '.' + (Math.floor(Date.now()/1000)+week)
  const response = new NextResponse(null,{status:303,headers:{...privateHeaders,Location:'/trato'}})
  response.cookies.set(cookie,token+'.'+sign(token),{...cookieOptions,maxAge:week})
  return response
}
