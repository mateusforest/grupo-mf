const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })
const date = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: '2-digit' })
const time = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' })

export function weeklyFromDaily(bars) {
  const weeks = new Map()
  for (const b of bars) {
    const day = Math.floor(b.time / 86400)
    const monday = day - (day + 3) % 7
    const week = weeks.get(monday)
    if (!week) weeks.set(monday, { ...b })
    else {
      week.high = Math.max(week.high, b.high)
      week.low = Math.min(week.low, b.low)
      week.close = b.close
    }
  }
  // The data window can start partway through its first week.
  return Array.from(weeks.values()).slice(1)
}

export function renderCandles(bars, interval, aggregated = false) {
  if (bars.length < 2 || !bars.every(b => [b.time, b.open, b.high, b.low, b.close].every(Number.isFinite))) return null
  const low = Math.min(...bars.map(b => b.low)), high = Math.max(...bars.map(b => b.high))
  const y = price => 282 - 222 * (price - low) / (high - low || 1)
  const step = 764 / bars.length
  const x = i => 20 + (i + 0.5) * step
  const last = bars.at(-1)
  const period = ({ '1W': 'Semanal', '1D': 'Diário', '5': '5 min', '15': '15 min', '60': '60 min' })[interval]
  if (!period) return null
  const grid = Array.from({ length: 5 }, (_, i) => {
    const price = low + i * (high - low) / 4, py = y(price)
    return '<path d="M16 ' + py + ' H792" stroke="#ccdee4"/><text x="800" y="' + (py+4) + '">' + number.format(price) + '</text>'
  }).join('')
  const marks = bars.map((b, i) => {
    const color = b.close >= b.open ? '#087d69' : '#ba3951', center = x(i), width = step * .65
    return '<g fill="' + color + '" stroke="' + color + '"><line x1="' + center + '" x2="' + center + '" y1="' + y(b.high) + '" y2="' + y(b.low) + '"/><rect x="' + (center-width/2) + '" width="' + width + '" y="' + Math.min(y(b.open),y(b.close)) + '" height="' + Math.max(1,Math.abs(y(b.open)-y(b.close))) + '"/></g>'
  }).join('')
  const ticks = [0, .25, .5, .75, 1].map(fraction => {
    const i = Math.round(fraction * (bars.length - 1)), instant = new Date(bars[i].time * 1000)
    const label = /^\d+$/.test(interval) ? date.format(instant) + ' ' + time.format(instant) : date.format(instant)
    return '<text x="' + x(i) + '" y="310" text-anchor="' + (fraction === 0 ? 'start' : fraction === 1 ? 'end' : 'middle') + '">' + label + '</text>'
  }).join('')
  const source = 'TradingView Desktop · ' + bars.length + ' candles' + (aggregated ? ' · Semanas calculadas a partir dos candles diários' : '')
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 350" width="880" height="350" font-family="Arial,sans-serif" fill="#0b2a3d" font-size="13"><rect width="880" height="350" fill="#f6fbfd"/><text x="16" y="30" font-size="19" font-weight="bold">WIN1! · ' + period + '</text><text x="866" y="30" text-anchor="end">Fechamento ' + number.format(last.close) + '</text>' + grid + marks + ticks + '<text x="16" y="338" fill="#385e71">' + source + '</text></svg>'
}
