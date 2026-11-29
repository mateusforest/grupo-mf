import { recoveryCallback } from '@/lib/auth/recovery'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  return recoveryCallback(request)
}
