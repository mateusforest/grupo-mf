# Mantém o conector do Faro rodando ao lado do WA-AKG. Uma instância por computador.
# O arquivo faro.env fica fora do repositório, em %LOCALAPPDATA%\GrupoMF\Faro-WhatsApp.
$ErrorActionPreference = 'Stop'
$envFile = Join-Path $env:LOCALAPPDATA 'GrupoMF\Faro-WhatsApp\faro.env'
if (!(Test-Path -LiteralPath $envFile)) { throw "Falta o arquivo de configuração: $envFile" }
$node = (Get-Command node.exe).Source
$worker = Join-Path $PSScriptRoot 'faro-whatsapp.mjs'
$mutex = [Threading.Mutex]::new($false, 'Local\GrupoMFFaroWhatsApp')
if (!$mutex.WaitOne(0)) { Write-Host 'O conector do Faro já está rodando.'; exit }
try {
    while ($true) {
        & $node "--env-file=$envFile" $worker
        Start-Sleep -Seconds 8
    }
} finally { $mutex.ReleaseMutex(); $mutex.Dispose() }
