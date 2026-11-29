import { privateImage } from '@/lib/central/private-image'

export const dynamic = 'force-dynamic'

export function GET() {
  return privateImage('project-visual')
}
