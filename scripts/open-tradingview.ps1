$ErrorActionPreference = 'Stop'
$package = Get-AppxPackage -Name TradingView.Desktop | Select-Object -First 1
if (-not $package) { throw 'TradingView Desktop precisa estar instalado na estação.' }
$executable = Join-Path $package.InstallLocation 'TradingView.exe'
Start-Process -FilePath $executable -ArgumentList '--remote-debugging-address=127.0.0.1','--remote-debugging-port=19481'
