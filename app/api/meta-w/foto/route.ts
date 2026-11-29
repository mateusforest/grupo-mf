import { privateImage } from '@/lib/central/private-image'

export const dynamic = 'force-dynamic'

export async function GET() {
  return privateImage('m3-cs')
}
