import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getAuthCookieOptions, MF_AUTH_ACCESS_COOKIE, MF_AUTH_REFRESH_COOKIE, MF_RECOVERY_VERIFIER_COOKIE } from '@/lib/auth/cookies'
import { REFRESH_MAX_AGE, renewSession } from '@/lib/auth/renew.mjs'
import { getSupabasePublicConfig } from '@/lib/supabase/config'

const PUBLIC_ROUTES = new Set([
  '/',
  '/mf-labs',
  '/investidores',
  '/carreiras',
  '/parceiros',
  '/projetos/eme-select',
  '/captar',
  '/recuperar-senha',
  '/redefinir-senha',
])

function buildLoginUrl(request: NextRequest) {
  const loginUrl = new URL('/login', request.url)
  const path = `${request.nextUrl.pathname}${request.nextUrl.search}`

  if (path && path !== '/') {
    loginUrl.searchParams.set('redirectTo', path)
  }

  return loginUrl
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname
  if (pathname === '/recuperar-senha' && process.env.VERCEL_ENV === 'production' &&
    request.nextUrl.origin !== 'https://www.groupmf.com.br') {
    return NextResponse.redirect(new URL(pathname, 'https://www.groupmf.com.br'), 307)
  }
  const code = request.nextUrl.searchParams.get('code')
  if (request.method === 'GET' && (pathname === '/' || pathname === '/login') &&
    code && code.length <= 256 && request.cookies.has(MF_RECOVERY_VERIFIER_COOKIE)) {
    const destination = new URL('/api/auth/recovery/callback', request.url)
    destination.searchParams.set('code', code)
    const response = NextResponse.redirect(destination, 303)
    response.headers.set('Cache-Control', 'private, no-store')
    response.headers.set('Referrer-Policy', 'no-referrer')
    return response
  }
  // Seller sessions and invitation links have their own scoped authorization.
  if (pathname === '/trato' || pathname.startsWith('/trato/')) return NextResponse.next()
  const config = getSupabasePublicConfig()
  const accessToken = request.cookies.get(MF_AUTH_ACCESS_COOKIE)?.value
  // Downloads públicos dos produtos (por exemplo o Escudo MF): só arquivos .zip desta pasta.
  const isDeskPreview = pathname === '/previa/mesa' && (process.env.VERCEL_ENV === 'preview' || process.env.NODE_ENV === 'development')
  const isPublicRoute = isDeskPreview || PUBLIC_ROUTES.has(pathname) || /^\/ecossistema\/[^/]+$/.test(pathname) ||
    /^\/downloads\/[a-z0-9][a-z0-9.-]*\.zip$/.test(pathname)

  if (!config) {
    return pathname === '/login' || isPublicRoute
      ? NextResponse.next()
      : NextResponse.redirect(new URL('/login', request.url))
  }

  const refreshToken = request.cookies.get(MF_AUTH_REFRESH_COOKIE)?.value
  if (!accessToken && !refreshToken) {
    return pathname === '/login' || isPublicRoute
      ? NextResponse.next()
      : NextResponse.redirect(buildLoginUrl(request))
  }

  const supabase = createClient(config.url, config.anonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })

  let valid = false
  if (accessToken) {
    const { data, error } = await supabase.auth.getUser(accessToken)
    valid = Boolean(data?.user && !error)
  }

  // O token de acesso vale 1 hora. Com o token de renovação, a sessão continua
  // sem mandar ninguém de volta ao login (era a "queda depois de uma hora").
  let renewed: Awaited<ReturnType<typeof renewSession>> | null = null
  if (!valid && refreshToken) {
    renewed = await renewSession(supabase.auth, refreshToken)
    valid = renewed.status === 'renewed'
  }

  if (!valid) {
    // Falha passageira do Supabase: não apaga a sessão de ninguém.
    const keep = renewed?.status === 'unavailable'
    const response = isPublicRoute || pathname === '/login'
      ? NextResponse.next()
      : NextResponse.redirect(buildLoginUrl(request))
    if (!keep) {
      response.cookies.delete(MF_AUTH_ACCESS_COOKIE)
      if (refreshToken) response.cookies.delete(MF_AUTH_REFRESH_COOKIE)
    }
    return response
  }

  const response = pathname === '/login'
    ? NextResponse.redirect(new URL('/', request.url))
    : renewed?.status === 'renewed' ? nextWithSession(request, renewed.accessToken, renewed.refreshToken) : NextResponse.next()
  if (renewed?.status === 'renewed') {
    response.cookies.set(MF_AUTH_ACCESS_COOKIE, renewed.accessToken, getAuthCookieOptions(renewed.expiresIn))
    response.cookies.set(MF_AUTH_REFRESH_COOKIE, renewed.refreshToken, getAuthCookieOptions(REFRESH_MAX_AGE))
  }
  return response
}

// A página desta mesma requisição já lê o token novo, sem renovar de novo.
function nextWithSession(request: NextRequest, accessToken: string, refreshToken: string) {
  request.cookies.set(MF_AUTH_ACCESS_COOKIE, accessToken)
  request.cookies.set(MF_AUTH_REFRESH_COOKIE, refreshToken)
  return NextResponse.next({ request: { headers: request.headers } })
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)'],
}
