param([Parameter(Mandatory)][string]$Repository, [Parameter(Mandatory)][string]$Node)
$ErrorActionPreference = 'Stop'
$dir = Join-Path $env:LOCALAPPDATA 'GrupoMF/Conectores'
$secure = Import-Clixml -LiteralPath (Join-Path $dir 'central-de-trading.xml')
$env:MF_STATION_TOKEN = [Net.NetworkCredential]::new('', $secure).Password
try { & $Node (Join-Path $Repository 'scripts/trading-bridge.mjs') (Join-Path $dir 'desk-view'); exit $LASTEXITCODE }
finally { Remove-Item Env:MF_STATION_TOKEN -ErrorAction SilentlyContinue }
