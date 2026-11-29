import { homedir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { setTimeout as sleep } from 'node:timers/promises'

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
    const { evaluateAsync } = await import(pathToFileURL(join(root, 'connection.js')))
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
    // TradingView renders its own chart into a canvas. No screen capture or other windows are shared.
    const image = await evaluateAsync(`(async () => {
      const chart = window.TradingViewApi._activeChartWidgetWV.value()
      const ready = await new Promise(resolve => {
        const timeout = setTimeout(() => resolve(false), 5000)
        chart.dataReady(() => { clearTimeout(timeout); resolve(true) })
      })
      if (!ready) return null
      const canvas = await window.TradingViewApi.takeClientScreenshot()
      return canvas.toDataURL('image/jpeg', 0.74)
    })()`)
    const after = await getState()
    if (!image || after.symbol !== state.symbol || after.resolution !== state.resolution) {
      return result(409, { detail: 'Aguardando o gráfico terminar de carregar no Desktop.' })
    }
    if (image.length > 1500000) return result(413, { detail: 'O gráfico excedeu o tamanho de visualização.' })
    return result(200, { ...info, observedAt: new Date().toISOString(), image })
  } catch {
    return result(503, { detail: 'Gráfico indisponível. Confira se o TradingView para o portal está aberto na estação.' })
  } finally {
    busy = false
  }
}
