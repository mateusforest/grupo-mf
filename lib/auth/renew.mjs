// Renovação da sessão. O token de acesso do Supabase vale 1 hora; sem renovar,
// quem deixa o portal (ou o Faro) aberto cai para o login no meio do trabalho.
// Aqui fica só a regra: recebe o cliente `auth` do Supabase e o token de renovação.

export const REFRESH_MAX_AGE = 60 * 60 * 24 * 30

/**
 * @param {{ refreshSession: (input: { refresh_token: string }) => Promise<any> }} auth
 * @param {string | undefined | null} refreshToken
 * @returns {Promise<{ status: 'renewed', user: any, accessToken: string, refreshToken: string, expiresIn: number }
 *   | { status: 'expired' } | { status: 'unavailable' }>}
 */
export async function renewSession(auth, refreshToken) {
  if (typeof refreshToken !== 'string' || !refreshToken || refreshToken.length > 4096) return { status: 'expired' }
  let result
  try { result = await auth.refreshSession({ refresh_token: refreshToken }) } catch { return { status: 'unavailable' } }
  const error = result?.error
  if (error) {
    const status = Number(error.status) || 0
    // 4xx: o token foi revogado, usado ou venceu. Qualquer outra coisa é falha passageira.
    return status >= 400 && status < 500 ? { status: 'expired' } : { status: 'unavailable' }
  }
  const session = result?.data?.session
  const user = result?.data?.user ?? session?.user
  if (!session?.access_token || !session?.refresh_token || !user) return { status: 'expired' }
  const expiresIn = Number.isFinite(session.expires_in) && session.expires_in > 0 ? Math.floor(session.expires_in) : 3600
  return { status: 'renewed', user, accessToken: session.access_token, refreshToken: session.refresh_token, expiresIn }
}
