"""Recover actual candles around the fills of an existing paper replay."""
import json
import re
import sys
from pathlib import Path
from urllib.request import urlopen

import numpy as np
import pandas as pd

session = sys.argv[1]
if not re.fullmatch(r"\d{8}-\d{6}-[a-f0-9]{4}", session):
    raise ValueError("Sessão inválida")
with urlopen("http://127.0.0.1:8765/api/sessoes/" + session, timeout=5) as response:
    entry = json.load(response)
if entry["tipo"] != "replay" or entry["status"] != "concluida":
    raise ValueError("Replay indisponível")
result = entry["resultado"]
kit = Path.home() / "trading" / "b3-mini-indice"
sys.path.insert(0, str(kit))
import backtest_win as engine
from robo_win.config import carregar

tf = {"M5": "5m", "M15": "15m", "H1": "1h"}[result["tf"]]
if result["fonte"] == "mt5":
    frame = engine.carregar_mt5(carregar(str(kit / "config.toml"), efetiva=False).simbolo, tf, 2000)
else:
    frame = engine.carregar_yf(tf)
average = frame.close.ewm(span=9, adjust=False).mean()
keep = np.zeros(len(frame), dtype=bool)
covered = 0
for trade in result["trades"]:
    start, end = frame.index.get_indexer(pd.to_datetime([trade["abertura"], trade["fechamento"]]))
    if start >= 0 and end >= start:
        keep[max(0, start - 25):end + 26] = True
        covered += 1
if not result["trades"]:
    keep[-150:] = True
bars, ema = [], []
for t, row in frame[keep].iterrows():
    stamp = int((t - pd.Timestamp("1970-01-01")).total_seconds())
    bars.append({"time": stamp, **{col: float(row[col]) for col in ("open", "high", "low", "close")}})
    ema.append({"time": stamp, "value": round(float(average.at[t]), 2)})
print(json.dumps({"candles": bars, "ema": ema, "covered": covered}, separators=(",", ":"), allow_nan=False))
