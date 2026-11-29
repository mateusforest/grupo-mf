import 'server-only'
import { createHash, randomBytes } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { apiError, apiSuccess } from '@/lib/api-response'
import {
  getAuthCookieOptions, MF_AUTH_ACCESS_COOKIE, MF_AUTH_REFRESH_COOKIE, MF_RECOVERY_CODE_COOKIE,
  MF_RECOVERY_HASH_COOKIE, MF_RECOVERY_VERIFIER_COOKIE,
} from '@/lib/auth/cookies'
import { isSameOrigin } from '@/lib/auth/internal'
import { getSupabasePublicConfig } from '@/lib/supabase/config'

type Config = NonNullable<ReturnType<typeof getSupabasePublicConfig>>
type CookieStore = Awaited<ReturnType<typeof cookies>>
const pkceVerifier = /^[A-Za-z0-9_-]{43}$/
const pkceCode = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i
const recoveryHash = /^(?:pkce_)?[A-Za-z0-9_-]{32,256}$/
const callbackPath = '/api/auth/recovery/callback'
const portalOrigin = 'https://www.groupmf.com.br'
const sdkStorageKey = 'mf-temporary-password-recovery'

function secureReply(response: NextResponse) {
  response.headers.set('Cache-Control', 'private, no-store')
  response.headers.set('Referrer-Policy', 'no-referrer')
  response.headers.set('Vary', 'Cookie')
  return response
}

function problem(code: string, message: string, status: number) {
  return secureReply(apiError(code, message, status))
}

function invalid() {
  return problem('RECOVERY_INVALID', 'O link é inválido, já foi usado ou expirou. Solicite um novo e-mail de recuperação.', 401)
}

function unavailable() {
  return problem('AUTH_UNAVAILABLE', 'O serviço de recuperação está indisponível. Tente novamente em instantes.', 503)
}

function originFor(request: Request) {
  const url = new URL(request.url)
  if (process.env.NODE_ENV !== 'production' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) return url.origin
  return portalOrigin
}

async function jsonBody(request: Request) {
  if (!isSameOrigin(request)) return problem('FORBIDDEN', 'Abra esta página no portal para continuar.', 403)
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return problem('INVALID_JSON', 'Envie os dados no formato JSON.', 415)
  }
  try {
    const raw = await request.text()
    if (raw.length > 8192) return problem('INVALID_PAYLOAD', 'A solicitação excedeu o limite.', 413)
    const body: unknown = JSON.parse(raw)
    if (body && typeof body === 'object' && !Array.isArray(body)) return body as Record<string, unknown>
  } catch { /* Resposta genérica, sem registrar dados do formulário. */ }
  return problem('INVALID_JSON', 'Os dados enviados são inválidos.', 400)
}

function clearPending(store: CookieStore) {
  for (const name of [MF_RECOVERY_CODE_COOKIE, MF_RECOVERY_HASH_COOKIE, MF_RECOVERY_VERIFIER_COOKIE]) {
    store.set(name, '', getAuthCookieOptions(0))
  }
}

function readProof(store: CookieStore) {
  const hash = store.get(MF_RECOVERY_HASH_COOKIE)?.value || ''
  if (recoveryHash.test(hash)) return { kind: 'hash' as const, hash }
  const verifier = store.get(MF_RECOVERY_VERIFIER_COOKIE)?.value || ''
  const code = store.get(MF_RECOVERY_CODE_COOKIE)?.value || ''
  return pkceVerifier.test(verifier) && pkceCode.test(code) ? { kind: 'pkce' as const, code, verifier } : null
}

export async function hasPendingPasswordRecovery() {
  return Boolean(readProof(await cookies()))
}

function recoveryFetch(input: RequestInfo | URL, init?: RequestInit) {
  return fetch(input, { ...init, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8000) })
}

export async function forgotPassword(request: Request) {
  const body = await jsonBody(request)
  if (body instanceof Response) return body
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return problem('INVALID_EMAIL', 'Informe um e-mail válido.', 400)
  const config = getSupabasePublicConfig()
  if (!config) return unavailable()
  const store = await cookies()
  const previous = store.get(MF_RECOVERY_VERIFIER_COOKIE)?.value || ''
  // Reusar o verificador também mantém um link anterior funcional se um reenvio for limitado.
  const verifier = pkceVerifier.test(previous) ? previous : randomBytes(32).toString('base64url')
  const endpoint = new URL('/auth/v1/recover', config.url)
  endpoint.searchParams.set('redirect_to', originFor(request) + callbackPath)
  try {
    const response = await recoveryFetch(endpoint, {
      method: 'POST', headers: { apikey: config.anonKey, Authorization: 'Bearer ' + config.anonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 's256' }),
    })
    // O SMTP e o limite por endereço podem falhar somente para endereços cadastrados.
    // Falhas de transporte/gateway são independentes da conta.
    if (!response.ok) console.warn('auth.recovery.request', { category: 'provider', status: response.status })
    if ([502, 503, 504].includes(response.status)) return unavailable()
    if (response.status === 401) return unavailable()
  } catch {
    console.warn('auth.recovery.request', { category: 'transport', status: 503 })
    return unavailable()
  }
  store.set(MF_RECOVERY_VERIFIER_COOKIE, verifier, getAuthCookieOptions(3600))
  return secureReply(apiSuccess({}))
}

export async function recoveryCallback(request: Request) {
  const params = new URL(request.url).searchParams
  const codes = params.getAll('code')
  const store = await cookies()
  const valid = !params.has('error') && !params.has('error_code') && codes.length === 1 && pkceCode.test(codes[0])
    && pkceVerifier.test(store.get(MF_RECOVERY_VERIFIER_COOKIE)?.value || '')
  if (valid) {
    store.set(MF_RECOVERY_CODE_COOKIE, codes[0], getAuthCookieOptions(300))
    store.set(MF_RECOVERY_HASH_COOKIE, '', getAuthCookieOptions(0))
  }
  const destination = valid ? '/redefinir-senha' : '/redefinir-senha?erro=link'
  return secureReply(NextResponse.redirect(new URL(destination, originFor(request)), 303))
}

function hashFromEmailLink(link: unknown, config: Config) {
  if (typeof link !== 'string' || link.length > 4096) return null
  try {
    const url = new URL(link.trim())
    const hashes = url.searchParams.getAll('token')
    const types = url.searchParams.getAll('type')
    if (url.protocol !== 'https:' || url.origin !== new URL(config.url).origin || url.username || url.password ||
      url.pathname !== '/auth/v1/verify' || url.hash || types.length !== 1 || types[0] !== 'recovery' ||
      hashes.length !== 1 || !recoveryHash.test(hashes[0])) return null
    return hashes[0]
  } catch { return null }
}

export async function receiveRecoveryLink(request: Request) {
  const body = await jsonBody(request)
  if (body instanceof Response) return body
  const config = getSupabasePublicConfig()
  if (!config) return unavailable()
  const hash = hashFromEmailLink(body.link, config)
  if (!hash) return problem('INVALID_RECOVERY_LINK', 'Copie o endereço original do botão no e-mail de recuperação do portal.', 400)
  const store = await cookies()
  store.set(MF_RECOVERY_HASH_COOKIE, hash, getAuthCookieOptions(300))
  store.set(MF_RECOVERY_CODE_COOKIE, '', getAuthCookieOptions(0))
  return secureReply(apiSuccess({}))
}

function clientForProof(config: Config, verifier?: string) {
  // A sessão do SDK só existe neste Map durante a solicitação de alteração da senha.
  const memory = new Map<string, string>()
  if (verifier) memory.set(sdkStorageKey + '-code-verifier', JSON.stringify(verifier + '/recovery'))
  return createClient(config.url, config.anonKey, {
    auth: {
      flowType: 'pkce', storageKey: sdkStorageKey, autoRefreshToken: false, detectSessionInUrl: false,
      persistSession: true, storage: {
        getItem: key => memory.get(key) ?? null,
        setItem: (key, value) => { memory.set(key, value) },
        removeItem: key => { memory.delete(key) },
      },
    },
    global: { fetch: async (input, init) => {
      try { return await recoveryFetch(input, init) }
      catch { return Response.json({ message: 'Indisponível.' }, { status: 503 }) }
    } },
  }).auth
}

function isRecoveryExchange(accessToken: string) {
  // O token vem diretamente da troca HTTPS com o projeto configurado. Nenhum JWT do navegador é aceito.
  try {
    const { amr } = JSON.parse(Buffer.from(accessToken.split('.')[1], 'base64url').toString('utf8'))
    return Array.isArray(amr) && amr.some(entry => entry === 'recovery' || entry?.method === 'recovery')
  } catch { return false }
}

export async function resetPassword(request: Request) {
  const body = await jsonBody(request)
  if (body instanceof Response) return body
  const store = await cookies()
  const proof = readProof(store)
  if (!proof) return invalid()
  const password = body.password
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    return problem('WEAK_PASSWORD', 'A senha precisa ter entre 8 e 128 caracteres.', 400)
  }
  const config = getSupabasePublicConfig()
  if (!config) return unavailable()
  const auth = clientForProof(config, proof.kind === 'pkce' ? proof.verifier : undefined)
  const { data, error } = proof.kind === 'pkce'
    ? await auth.exchangeCodeForSession(proof.code)
    : await auth.verifyOtp({ type: 'recovery', token_hash: proof.hash })
  if (error?.status === 429) return problem('RECOVERY_RATE_LIMIT', 'Aguarde alguns minutos antes de tentar de novo.', 429)
  if (error && (!error.status || error.status >= 500)) return unavailable()
  clearPending(store)
  if (error || !data.user || !data.session) return invalid()
  try {
    if (proof.kind === 'pkce' && !isRecoveryExchange(data.session.access_token)) return invalid()
    const updated = await auth.updateUser({ password })
    if (updated.error) {
      if (updated.error.code === 'weak_password' || updated.error.code === 'same_password') {
        return problem('RECOVERY_PASSWORD_REJECTED', 'O serviço recusou essa senha. Solicite um novo e-mail e escolha outra senha.', 400)
      }
      if (!updated.error.status || updated.error.status >= 500) {
        return problem('AUTH_UNAVAILABLE', 'Não foi possível confirmar a alteração. Tente entrar ou solicite um novo e-mail.', 503)
      }
      if (updated.error.status === 429) return problem('RECOVERY_RATE_LIMIT', 'Aguarde alguns minutos e solicite um novo e-mail.', 429)
      return invalid()
    }
    if (updated.data.user?.id !== data.user.id) return unavailable()
    store.set(MF_AUTH_ACCESS_COOKIE, '', getAuthCookieOptions(0))
    store.set(MF_AUTH_REFRESH_COOKIE, '', getAuthCookieOptions(0))
    return secureReply(apiSuccess({}))
  } finally {
    await auth.signOut({ scope: 'local' }).catch(() => {})
  }
}
