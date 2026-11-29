'use server'

import { cookies } from 'next/headers'
import { getAuthenticatedUser } from '@/lib/auth/session'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { MF_AUTH_ACCESS_COOKIE, MF_AUTH_REFRESH_COOKIE, getAuthCookieOptions } from '@/lib/auth/cookies'

export async function changePassword(_previous: string, form: FormData): Promise<string> {
  const current = form.get('current')
  const password = form.get('password')
  if (typeof current !== 'string' || !current || current.length > 1024 ||
      typeof password !== 'string' || password.length < 8 || password.length > 128 ||
      password === current || password !== form.get('confirmation')) {
    return 'Escolha uma senha diferente, de 8 a 128 caracteres, e repita a nova senha.'
  }
  const user = await getAuthenticatedUser()
  if (!user?.email) return 'A sessão expirou. Entre novamente.'
  const auth = createSupabaseServerClient().auth
  const verified = await auth.signInWithPassword({ email: user.email, password: current })
  if (verified.error?.status === 429) return 'Aguarde alguns minutos antes de tentar novamente.'
  const session = verified.data.session
  if (verified.error || !session || verified.data.user?.id !== user.id) return 'Confira a senha atual e tente novamente.'
  const updated = await auth.updateUser({ password })
  if (updated.error) return 'O serviço recusou a alteração. Confira a nova senha e tente novamente.'
  const store = await cookies()
  store.set(MF_AUTH_ACCESS_COOKIE, session.access_token, getAuthCookieOptions(session.expires_in))
  store.set(MF_AUTH_REFRESH_COOKIE, session.refresh_token, getAuthCookieOptions(2592000))
  return 'Senha alterada. Use a nova senha no próximo acesso.'
}
