$ErrorActionPreference = 'Stop'
$dir = Join-Path $env:LOCALAPPDATA 'GrupoMF/Conectores'
$api = 'http://127.0.0.1:8765/api/sessoes'
$credential = Import-Clixml -LiteralPath (Join-Path $dir 'central-de-trading.xml')
$headers = @{Authorization = 'Bearer ' + [Net.NetworkCredential]::new('', $credential).Password}

function Send-WorkerMessage($data) {
    $body = [Text.Encoding]::UTF8.GetBytes(($data | ConvertTo-Json -Depth 6 -Compress))
    Invoke-RestMethod -Method Post -Uri 'https://www.groupmf.com.br/api/trading/worker' -Headers $headers -ContentType 'application/json; charset=utf-8' -Body $body -TimeoutSec 20 -MaximumRedirection 0
}

function Read-Session($job) {
    $sessions = Invoke-RestMethod -Uri ($api + '?tipo=backtest') -TimeoutSec 10
    $previous = $sessions | Where-Object { $_.params.portal_job -eq $job.id } | Select-Object -First 1
    if ($previous) { return $previous }
    $params = @{fonte = $job.source; tf = $job.interval; portal_job = $job.id}
    Invoke-RestMethod -Uri $api -Method Post -ContentType 'application/json' -Body (@{tipo = 'backtest'; params = $params} | ConvertTo-Json) -TimeoutSec 30
}

$lock = [Threading.Mutex]::new($false, 'Local\GrupoMFBacktestWorker')
$acquired = $false
try {
    try { $acquired = $lock.WaitOne(0) } catch [Threading.AbandonedMutexException] { $acquired = $true }
    if (-not $acquired) { return }
    $job = Send-WorkerMessage @{action = 'take'}
    if (-not $job) { return }
    if ($job.id -notmatch '^[0-9a-f-]{36}$' -or $job.source -notin 'mt5','yf' -or $job.interval -notin 'M5','M15','H1') { throw 'Parâmetros inválidos.' }
    $session = Read-Session $job
    if ($session.id -notmatch '^\d{8}-\d{6}-[0-9a-f]{4}$') { throw 'Sessão inválida.' }
    $deadline = [DateTime]::UtcNow.AddSeconds(45)
    while ($true) {
        $response = Invoke-WebRequest -UseBasicParsing -Uri ($api + '/' + $session.id) -TimeoutSec 15
        $session = ConvertFrom-Json -InputObject $response.Content -DateKind String
        if ($session.status -ne 'rodando') { break }
        if ([DateTime]::UtcNow -ge $deadline) { return }
        Start-Sleep -Seconds 3
    }
    if ($session.status -ne 'concluida' -or -not $session.resultado.estrategias) {
        Send-WorkerMessage @{action = 'fail'; id = $job.id}
        return
    }
    $result = $session.resultado
    $rows = @(foreach ($s in $result.estrategias) {
        @{name = $s.estrategia; trades = $s.geral.trades; net = $s.geral.liquido_rs; factor = $s.geral.pf
          drawdown = $s.geral.max_dd_rs; winRate = $s.geral.acerto; passed = [bool]$s.passou}
    })
    Send-WorkerMessage @{action = 'complete'; id = $job.id; result = @{
        session = $session.id; start = $result.periodo[0]; end = $result.periodo[1]; strategies = $rows
    }}
} finally {
    if ($acquired) { $lock.ReleaseMutex() }
    $lock.Dispose()
}
