const readRoutes = new Set('status tipos config conta conta-real conta-real/conferencia caixa balanco vigia prontidao resumo sistema radar radar/ensaio radar/carteira radar/simulacao perp mesa-sol diario sessoes candles placar portao painel/dados'.split(' '))
const checks = new Set(['mt5/testar', 'vigia/conferir', 'radar/atualizar', 'portao/rodar'])
const simulation = new Set(['replay', 'backtest', 'cenarios'])
export const screens = new Set(['inicio', 'visualizador', 'controlador', 'sessoes', 'agentes', 'sistema', 'lancamentos', 'robos', 'mesa-sol', 'conta-real', 'caixa', 'painel'])

export function permitted(method, path, body) {
  if (typeof path !== 'string' || path.length > 450 || !/^\/api\/[a-z0-9_/?&=.%-]+$/i.test(path)) return false
  const [name, query = ''] = path.slice(5).split('?')
  const settings = new URLSearchParams(query)
  if (path === '/api/tradingview/chart') {
    return method === 'GET' || (method === 'POST' && body?.symbol === 'BMFBOVESPA:WIN1!' &&
      ['1D', '1W', '5', '15', '60'].includes(body.interval) && Object.keys(body).length === 2)
  }
  if (method === 'GET') {
    if (name === 'candles') return ['mt5','yf'].includes(settings.get('fonte')) && ['M5','M15','H1'].includes(settings.get('tf')) &&
      /^\d{1,5}$/.test(settings.get('limite') || '') && +settings.get('limite') > 0 && +settings.get('limite') <= 20000
    return readRoutes.has(name) || /^replay-candles\/\d{8}-\d{6}-[a-f0-9]{4}$/.test(name) || /^sessoes\/\d{8}-\d{6}-[a-f0-9]{4}(\/log)?$/.test(name) ||
      /^radar\/regra\/[a-z0-9_]+$/i.test(name) || name === 'conta-real/exportar.csv'
  }
  if (method !== 'POST' || query) return false
  if (checks.has(name)) return !body || Object.keys(body).length === 0
  if (name !== 'sessoes' || !body || !body.params) return false
  const p = body.params
  if (body.tipo === 'testar') return Object.keys(p).length === 0
  if (simulation.has(body.tipo)) return ['mt5', 'yf'].includes(p.fonte) && ['M5','M15','H1'].includes(p.tf) &&
    Object.keys(p).every(k => ['fonte', 'tf', 'sem_travas'].includes(k)) && !p.sem_travas
  if (body.tipo === 'agentes') return /^[A-Z0-9.^=\-]{1,20}$/i.test(p.ticker) && /^\d{4}-\d\d-\d\d$/.test(p.data) &&
    Array.isArray(p.analistas) && p.analistas.length <= 4 && p.analistas.every(a => ['market','social','news','fundamentals'].includes(a)) &&
    (!p.modelo || /^[a-z0-9.:_\-]{1,80}$/i.test(p.modelo)) && Object.keys(p).every(k => ['ticker','data','analistas','modelo'].includes(k))
  return false
}
