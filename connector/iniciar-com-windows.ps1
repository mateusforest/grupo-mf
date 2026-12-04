# Chamado pela tarefa agendada "GrupoMF Faro WhatsApp" quando o dono entra no Windows.
# 1) sobe o WA-AKG (com o banco local) se a porta 38741 ainda estiver fechada;
# 2) espera ele responder; 3) mantém o conector do Faro rodando (iniciar-faro.ps1).
# Nada aqui envia mensagem: quem decide envio é sempre o Faro, com as travas de lá
# (1 por minuto, limite diário, horário comercial, um contato só uma vez).
param(
    [string]$WaAkg = (Join-Path $env:USERPROFILE 'OneDrive\Documents\ChatGPT\EME SELECT\Atenda\WA-AKG-main')
)
$ErrorActionPreference = 'Stop'
$dir = Join-Path $env:LOCALAPPDATA 'GrupoMF\Faro-WhatsApp'
$log = Join-Path $dir 'inicio.log'
function Write-Log($text) { Add-Content -LiteralPath $log -Value ((Get-Date -Format 'dd/MM/yyyy HH:mm:ss') + ' · ' + $text) -Encoding utf8 }
function Test-Gateway { try { $c = [Net.Sockets.TcpClient]::new(); $c.Connect('127.0.0.1', 38741); $c.Dispose(); $true } catch { $false } }

Write-Log 'Início com o Windows.'
if (!(Test-Gateway)) {
    $starter = Join-Path $WaAkg 'iniciar-atenda.cjs'
    if (!(Test-Path -LiteralPath $starter)) { Write-Log "WA-AKG não encontrado em $WaAkg"; exit 1 }
    $node = (Get-Command node.exe).Source
    Start-Process -FilePath $node -ArgumentList ('"' + $starter + '"') -WorkingDirectory $WaAkg -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $dir 'wa-akg.log') -RedirectStandardError (Join-Path $dir 'wa-akg-erro.log')
    Write-Log 'WA-AKG iniciado; aguardando a porta 38741.'
    $deadline = (Get-Date).AddMinutes(4)
    while (!(Test-Gateway) -and (Get-Date) -lt $deadline) { Start-Sleep -Seconds 3 }
    if (!(Test-Gateway)) { Write-Log 'WA-AKG não respondeu em 4 minutos. Veja wa-akg-erro.log.'; exit 1 }
}
Write-Log 'WA-AKG respondendo. Iniciando o conector do Faro.'
& (Join-Path $dir 'iniciar-faro.ps1')
