export type StrategyResult = {
  name: string
  trades: number
  net: number | null
  factor: number | null
  drawdown: number | null
  winRate: number | null
  passed: boolean
}
export type BacktestResult = { start: string; end: string; session: string; strategies: StrategyResult[] }
export type BacktestRun = {
  id: string
  status: 'backtest_pending' | 'backtest_running' | 'backtest_done' | 'backtest_failed'
  received_at: string
  payload: { source: 'mt5' | 'yf'; interval: string; result?: BacktestResult; message?: string }
}
