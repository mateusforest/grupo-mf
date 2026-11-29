import { homedir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { setTimeout as sleep } from 'node:timers/promises'
import { renderCandles, weeklyFromDaily } from './tradingview-candles.mjs'

const win = /^BMFBOVESPA(?:_DLY)?:WIN1!$/
const intervalOf = value => ({ D: '1D', W: '1W' }[value] ?? value)
const result = (status, value) => ({ status, text: JSON.stringify(value) })
let busy = false

// Only the station imports this adapter. The portal can select the WIN chart and its interval.
export async function desktopChart(command) {
  if (busy) return result(409, { detail: 'O Desktop está atualizando o gráfico.' })
  busy = true
  try {
    process.env.TV_CDP_HOST = '127.0.0.1'
    process.env.TV_CDP_PORT = '19481'
    const root = join(homedir(), 'trading', 'repos', 'tradingview-mcp', 'src')
    const { getState, setSymbol, setTimeframe } = await import(pathToFileURL(join(root, 'core', 'chart.js')))
    const { getOhlcv } = await import(pathToFileURL(join(root, 'core', 'data.js')))
    // Verify the result ourselves: a delayed B3 subscription uses a different exchange prefix.
    const deps = { waitForChartReady: async () => false }
    let state = await getState()
    if (command) {
      if (!win.test(state.symbol)) await setSymbol({ symbol: 'BMFBOVESPA:WIN1!', _deps: deps })
      if (intervalOf(state.resolution) !== command.interval) await setTimeframe({ timeframe: command.interval, _deps: deps })
      for (let attempt = 0; attempt < 22; attempt++) {
        await sleep(250)
        state = await getState()
        if (win.test(state.symbol) && intervalOf(state.resolution) === command.interval) break
      }
      if (!win.test(state.symbol) || intervalOf(state.resolution) !== command.interval) {
        return result(422, { detail: 'O Desktop não aplicou o intervalo. Para o WIN, os intervalos por minuto dependem do acesso intradiário no TradingView. Experimente Diário ou Semanal.' })
      }
    }
    const info = { symbol: state.symbol, interval: intervalOf(state.resolution), delayed: state.symbol.includes('_DLY:') }
    if (!win.test(state.symbol)) return result(200, { ...info, observedAt: new Date().toISOString() })
    // Read only the bars already loaded in the user's selected Desktop chart.
    let svg
    const seconds = ({'1W': 604800, '1D': 86400, '5': 300, '15': 900, '60': 3600})[info.interval]
    for (let attempt = 0; attempt < 8; attempt++) {
      const { bars } = await getOhlcv({ count: info.interval === '1W' ? 300 : 80 })
      const gaps = bars.slice(1).map((b, i) => b.time - bars[i].time)
      if (gaps.length && gaps.filter(gap => Math.abs(gap - seconds) < seconds * .05).length > gaps.length / 2) {
        svg = renderCandles(bars.slice(-80), info.interval)
        if (svg) break
      } else if (info.interval === '1W' && gaps.filter(gap => Math.abs(gap - 86400) < 3600).length > gaps.length / 2) {
        svg = renderCandles(weeklyFromDaily(bars), info.interval, true)
        if (svg) break
      }
      await sleep(240)
    }
    const after = await getState()
    if (!svg || after.symbol !== state.symbol || after.resolution !== state.resolution) {
      return result(409, { detail: 'Aguardando o gráfico terminar de carregar no Desktop.' })
    }
    const image = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64')
    return result(200, { ...info, observedAt: new Date().toISOString(), image })
  } catch {
    return result(503, { detail: 'Gráfico indisponível. Confira se o TradingView para o portal está aberto na estação.' })
  } finally {
    busy = false
  }
}
