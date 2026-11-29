// Included in the private Visualizador module so these controls share its chart and React runtime.
function PortalPlayback({ trades, onFocus, covered }) {
  const [index, setIndex] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const trade = trades[index];
  useEffect(() => {
    if (trade) onFocus({ de: isoParaTs(trade.abertura), ate: isoParaTs(trade.fechamento) });
  }, [trade, onFocus]);
  useEffect(() => {
    if (!playing) return;
    if (index >= trades.length - 1) { setPlaying(false); return; }
    const timer = setTimeout(() => setIndex(index + 1), 2500);
    return () => clearTimeout(timer);
  }, [playing, index, trades.length]);
  if (!trades.length) return null;
  const change = (next) => { setPlaying(false); setIndex(next); };
  return <div className="p-3 text-sm">
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" disabled={covered == null} onClick={() => {
        if (!playing && (index < 0 || index === trades.length - 1)) setIndex(0);
        setPlaying(!playing);
      }}>{playing ? 'Pausar reprodução' : 'Reproduzir operações'}</button>
      <button type="button" disabled={index <= 0} onClick={() => change(index - 1)}>Anterior</button>
      <button type="button" disabled={index >= trades.length - 1} onClick={() => change(index + 1)}>Próxima operação</button>
    </div>
    {trade && <p>Operação {index + 1} de {trades.length} · {trade.direcao} · {trade.abertura.replace('T', ' ')} · {fmt.brl2(trade.rs)}</p>}
    {covered != null && <small>Candles históricos disponíveis para {covered} de {trades.length} operações.</small>}
  </div>;
}
