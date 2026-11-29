$ErrorActionPreference = 'Stop'
$dir = Join-Path $env:LOCALAPPDATA 'GrupoMF/Conectores'

function Read-LocalApi([string]$Url) {
    $response = Invoke-WebRequest -UseBasicParsing -Uri $Url -TimeoutSec 20 -MaximumRedirection 0
    return (ConvertFrom-Json -InputObject $response.Content)
}

function Read-TradingMetrics {
    $sessions = @(Read-LocalApi 'http://127.0.0.1:8765/api/sessoes')
    $system = Read-LocalApi 'http://127.0.0.1:8765/api/sistema'
    $metrics = @{
        sessions = $sessions.Count
        runningSessions = @($sessions | Where-Object status -eq 'rodando').Count
        backtests = @($sessions | Where-Object tipo -eq 'backtest').Count
        replays = @($sessions | Where-Object tipo -eq 'replay').Count
        localSkills = $system.skills.Count
        localAgents = $system.agentes.Count
        localEnvs = $system.envs.Count
        localRepos = $system.repos.Count
    }
    try { $metrics.researchRules = (Read-LocalApi 'http://127.0.0.1:8765/api/placar').regras.Count } catch { }
    return $metrics
}

function Read-EditorMetrics {
    $projects = @(Read-LocalApi 'http://127.0.0.1:4747/api/projects')
    $market = Read-LocalApi 'http://127.0.0.1:4747/api/marketing/state'
    if ($null -eq $market.leadCount -or $null -eq $market.posts) { throw 'Estado de marketing incompleto.' }
    return @{
        videoProjects = $projects.Count
        brands = $market.brands.Count
        posts = $market.posts.Count
        postsReview = @($market.posts | Where-Object status -eq 'review').Count
        publishedPosts = @($market.posts | Where-Object status -eq 'published').Count
        marketingLeads = $market.leadCount
    }
}

$failed = $false
foreach ($slug in 'central-de-trading', 'editormf') {
    $clock = [Diagnostics.Stopwatch]::StartNew()
    try {
        $metrics = if ($slug -eq 'editormf') { Read-EditorMetrics } else { Read-TradingMetrics }
        $online = $true
    } catch {
        $metrics = @{}
        $online = $false
    }
    $clock.Stop()
    try {
        $credential = Import-Clixml -LiteralPath (Join-Path $dir ($slug + '.xml'))
        $key = [Net.NetworkCredential]::new('', $credential).Password
        $body = @{ metrics = $metrics; online = $online; latencyMs = $clock.ElapsedMilliseconds } | ConvertTo-Json -Compress
        $response = Invoke-WebRequest -UseBasicParsing -Method Post -Uri ("https://www.groupmf.com.br/api/metrics/local/" + $slug) -Headers @{Authorization = "Bearer $key"} -MaximumRedirection 0 -ContentType 'application/json' -Body $body -TimeoutSec 30
        Write-Output "$slug HTTP $([int]$response.StatusCode) online=$online"
    } catch {
        $failed = $true
        Write-Warning ("Falha ao entregar os indicadores de " + $slug + ': ' + $_.Exception.Message)
    }
}
if ($failed) { exit 1 }
