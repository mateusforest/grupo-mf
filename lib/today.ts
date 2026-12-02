// Tela "Hoje": escolhe o que o dono precisa ver de manhã, a partir do Diretor IA,
// dos alertas e das frentes da Meta W. Só funções puras, para poder testar.

export type TodayContactRow = {
  slug: string
  name: string
  next: string
  savedAction?: string | null
  due: number
  contacts: number
  inPortfolio: boolean
  label: string
}

export type TodayAlert = { title: string; product: string | null; severity: string; status: string }
export type TodayFront = { id: string; name: string; next: string; waitsOnOwner: boolean }

export type TodayAction = { slug: string; name: string; action: string; due: number; contacts: number }
export type TodayIssue = { key: string; title: string; detail: string }

/** Ordem do estudo de mercado: primeiro o que traz caixa mais cedo. */
export const PRIORITY = ['eme-select', 'eme-spatial', 'atenda', 'eme', 'pingou', 'helpu-local', 'zupresa', 'travelpro']

const rank = (slug: string) => {
  const i = PRIORITY.indexOf(slug)
  return i === -1 ? PRIORITY.length : i
}

const HEALTHY = new Set(['API respondeu', 'Site respondeu', 'Material de simulação'])
const OPEN_SEVERE = new Set(['critical', 'high'])

/** Com quem falar hoje: projetos da carteira, primeiro os que têm retorno vencido. */
export function todayActions(rows: TodayContactRow[], limit = 5): TodayAction[] {
  return rows
    .filter(row => row.inPortfolio)
    .sort((a, b) => b.due - a.due || b.contacts - a.contacts || rank(a.slug) - rank(b.slug))
    .slice(0, limit)
    .map(row => ({
      slug: row.slug,
      name: row.name,
      action: (row.savedAction || row.next).trim(),
      due: row.due,
      contacts: row.contacts,
    }))
}

/** O que está quebrado: conexões que não responderam e alertas graves em aberto. */
export function todayIssues(rows: TodayContactRow[], alerts: TodayAlert[], limit = 5): TodayIssue[] {
  const connections = rows
    .filter(row => !HEALTHY.has(row.label))
    .sort((a, b) => rank(a.slug) - rank(b.slug))
    .map(row => ({ key: 'conn-' + row.slug, title: row.name, detail: row.label }))
  const severe = alerts
    .filter(alert => alert.status !== 'resolved' && OPEN_SEVERE.has(alert.severity))
    .map((alert, i) => ({ key: 'alert-' + i, title: alert.product ?? 'Grupo MF', detail: alert.title }))
  return [...severe, ...connections].slice(0, limit)
}

/** O que depende de você: frentes travadas num dado ou decisão do dono, na ordem do estudo. */
export function waitingOnOwner(fronts: TodayFront[], limit = 5): TodayFront[] {
  return fronts
    .filter(front => front.waitsOnOwner)
    .sort((a, b) => rank(a.id) - rank(b.id))
    .slice(0, limit)
}
