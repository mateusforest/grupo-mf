import 'server-only'

import { cookies } from 'next/headers'
import type { User } from '@supabase/supabase-js'
import { getAuthCookieOptions, MF_AUTH_ACCESS_COOKIE, MF_AUTH_REFRESH_COOKIE } from '@/lib/auth/cookies'
import { REFRESH_MAX_AGE, renewSession } from '@/lib/auth/renew.mjs'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { createSupabaseServerClient } from '@/lib/supabase/server'

type CookieStore = Awaited<ReturnType<typeof cookies>>

// Só renova onde dá para gravar o cookie novo (rotas de API e ações). Renovar e não
// gravar gastaria o token de renovação e derrubaria a sessão na próxima página.
function canWriteCookies(store: CookieStore, refreshToken: string) {
  try {
    store.set(MF_AUTH_REFRESH_COOKIE, refreshToken, getAuthCookieOptions(REFRESH_MAX_AGE))
    return true
  } catch {
    return false
  }
}

export async function getAuthenticatedUser(
  { throwOnUnavailable = false }: { throwOnUnavailable?: boolean } = {},
): Promise<User | null> {
  if (!isSupabaseConfigured()) {
    if (throwOnUnavailable) throw new Error('Autenticação indisponível.')
    return null
  }

  const cookieStore = await cookies()
  const accessToken = cookieStore.get(MF_AUTH_ACCESS_COOKIE)?.value
  const refreshToken = cookieStore.get(MF_AUTH_REFRESH_COOKIE)?.value
  const supabase = createSupabaseServerClient()

  if (accessToken) {
    const { data, error } = await supabase.auth.getUser(accessToken)
    if (data?.user && !error) return data.user
    if (throwOnUnavailable && error && ![400, 401, 403, 404].includes(error.status ?? 0)) throw error
  }

  if (!refreshToken || !canWriteCookies(cookieStore, refreshToken)) return null
  const renewed = await renewSession(supabase.auth, refreshToken)
  if (renewed.status === 'unavailable') {
    if (throwOnUnavailable) throw new Error('Autenticação indisponível.')
    return null
  }
  if (renewed.status !== 'renewed') {
    cookieStore.set(MF_AUTH_REFRESH_COOKIE, '', getAuthCookieOptions(0))
    return null
  }
  cookieStore.set(MF_AUTH_ACCESS_COOKIE, renewed.accessToken, getAuthCookieOptions(renewed.expiresIn))
  cookieStore.set(MF_AUTH_REFRESH_COOKIE, renewed.refreshToken, getAuthCookieOptions(REFRESH_MAX_AGE))
  return renewed.user as User
}
