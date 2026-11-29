import { cookies } from 'next/headers'
import { apiError, apiSuccess } from '@/lib/api-response'
import { getAuthCookieOptions, MF_AUTH_ACCESS_COOKIE, MF_AUTH_REFRESH_COOKIE } from '@/lib/auth/cookies'
import { getSupabasePublicConfig } from '@/lib/supabase/config'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { dispatchEmeAfterLogin } from '@/lib/company/eme-login-operation'

export async function POST(request: Request) {
  let body: unknown

  try {
    body = await request.json()
  } catch {
    return apiError('INVALID_JSON', 'O corpo da requisição precisa ser um JSON válido.', 400)
  }

  const payload = body as Partial<{
    email: string
    password: string
  }>

  const email = typeof payload?.email === 'string' ? payload.email.trim().toLowerCase() : ''
  const password = typeof payload?.password === 'string' ? payload.password : ''

  if (!email || !password) {
    return apiError('INVALID_PAYLOAD', 'Informe e-mail e senha.', 400)
  }

  if (!getSupabasePublicConfig()) {
    return apiError('SUPABASE_NOT_CONFIGURED', 'Supabase não configurado.', 503)
  }

  const supabase = createSupabaseServerClient()
  let result
  try {
    result = await supabase.auth.signInWithPassword({ email, password })
  } catch {
    return apiError('AUTH_UNAVAILABLE', 'O serviço de login está indisponível. Tente novamente em instantes.', 503)
  }
  const { data, error } = result
  if (error?.status === 429) {
    return apiError('LOGIN_RATE_LIMIT', 'Houve muitas tentativas de acesso. Aguarde alguns minutos antes de tentar de novo.', 429)
  }
  if (error && (!error.status || error.status >= 500 || error.name === 'AuthRetryableFetchError')) {
    return apiError('AUTH_UNAVAILABLE', 'O serviço de login está indisponível. Tente novamente em instantes.', 503)
  }

  if (error || !data.session || !data.user) {
    return apiError('INVALID_CREDENTIALS', 'E-mail ou senha inválidos.', 401)
  }

  const cookieStore = await cookies()

  cookieStore.set(
    MF_AUTH_ACCESS_COOKIE,
    data.session.access_token,
    getAuthCookieOptions(data.session.expires_in)
  )

  cookieStore.set(
    MF_AUTH_REFRESH_COOKIE,
    data.session.refresh_token,
    getAuthCookieOptions(60 * 60 * 24 * 30)
  )

  const operationDestination = await dispatchEmeAfterLogin(data.user)
  return apiSuccess({
    ...(operationDestination ? { operationDestination } : {}),
    user: {
      id: data.user.id,
      email: data.user.email,
    },
  })
}
