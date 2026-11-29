import { getAuthenticatedUser } from '@/lib/auth/session'
import { isSameOrigin, matchesSecret } from '@/lib/auth/internal'
import { canUseCommercialCenter } from '@/lib/company/owner'
import { directorSettings, runDirector, setDirectorSchedule, ventraMaterial } from '@/lib/company/director'
import { collectProjectHealth } from '@/lib/mf-control/integrations'
import { featuredIds } from '@/lib/central/portfolio'
import { todayInSaoPaulo } from '@/lib/meta-w'
import { recoverDirectorOperations } from '@/lib/company/director-operations'

export const maxDuration = 120
const reply = (text:string,status=200) => Response.json({message:text},{status,headers:{'Cache-Control':'private, no-store'}})
export async function POST(request:Request) {
  const user = await getAuthenticatedUser()
  if (!user || !canUseCommercialCenter(user.id) || !isSameOrigin(request)) return reply('Acesso indisponível.',403)
  const data = await request.json().catch(()=>null)
  try {
    if (data?.action === 'check') {
      await collectProjectHealth(featuredIds)
      return reply('Sondas públicas verificadas. As APIs locais mostram a última coleta da estação.')
    }
    if (data?.action === 'disable') { await setDirectorSchedule(user.id,false); return reply('Análise automática pausada.') }
    if (data?.action === 'enable' || data?.action === 'run') {
      if (data.allowUsage !== true) return reply('Confirme o uso da API da OpenAI.',400)
      await runDirector(user.id)
      if (data.action === 'enable') await setDirectorSchedule(user.id,true)
      return reply('Consulte o resultado da rodada de hoje no histórico.')
    }
    return reply('Ação desconhecida.',400)
  } catch (error) {
    const message = error instanceof Error && /Configure a chave|acesso à equipe/.test(error.message) ? error.message : 'Não foi possível concluir. Consulte o histórico e atualize a tela.'
    return reply(message,503)
  }
}

export async function GET(request:Request) {
  if (!matchesSecret(request.headers.get('authorization'), process.env.CRON_SECRET && 'Bearer ' + process.env.CRON_SECRET)) return reply('Acesso indisponível.',401)
  const ids = [...new Set([process.env.MF_CENTRAL_HUB_ID,process.env.MF_COMPANY_OWNER_ID].filter((v):v is string=>Boolean(v)))]
  const results = await Promise.allSettled(ids.map(async id => {
    await recoverDirectorOperations(id)
    const state = await directorSettings(id)
    if (state.enabled && !state.runs.some(r => r.date === todayInSaoPaulo())) await runDirector(id)
  }))
  const material = await ventraMaterial().then(()=>true,()=>false)
  return Response.json({accounts:ids.length,material,errors:results.filter(r=>r.status==='rejected').length},
    {status:results.some(r=>r.status==='rejected')?503:200,headers:{'Cache-Control':'no-store'}})
}
