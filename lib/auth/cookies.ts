export const MF_AUTH_ACCESS_COOKIE = 'mf-access-token'
export const MF_AUTH_REFRESH_COOKIE = 'mf-refresh-token'

const recoveryPrefix = process.env.NODE_ENV === 'production' ? '__Host-mf-recovery-' : 'mf-recovery-'
export const MF_RECOVERY_VERIFIER_COOKIE = recoveryPrefix + 'verifier'
export const MF_RECOVERY_CODE_COOKIE = recoveryPrefix + 'code'
export const MF_RECOVERY_HASH_COOKIE = recoveryPrefix + 'hash'

export function getAuthCookieOptions(maxAge?: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    ...(typeof maxAge === 'number' ? { maxAge } : {}),
  }
}
