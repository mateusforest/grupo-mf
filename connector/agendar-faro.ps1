# Liga ou desliga o início automático do WhatsApp do Faro (WA-AKG + conector) com o Windows.
#   powershell -File agendar-faro.ps1            → só mostra o estado (não muda nada)
#   powershell -File agendar-faro.ps1 -Ativar    → cria a tarefa agendada
#   powershell -File agendar-faro.ps1 -Remover   → apaga a tarefa agendada
# A tarefa roda como o próprio usuário, só com ele conectado, sem pedir senha nem
# privilégio de administrador. Não para nada que já esteja rodando.
param([switch]$Ativar, [switch]$Remover)
$ErrorActionPreference = 'Stop'
$name = 'GrupoMF Faro WhatsApp'
$dir = Join-Path $env:LOCALAPPDATA 'GrupoMF\Faro-WhatsApp'
$existing = Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue

if ($Remover) {
    if ($existing) { Unregister-ScheduledTask -TaskName $name -Confirm:$false; Write-Host "Tarefa '$name' removida." }
    else { Write-Host 'Não havia tarefa para remover.' }
    exit
}

if (!$Ativar) {
    if ($existing) { Write-Host "Tarefa '$name': $($existing.State). Última execução: $((Get-ScheduledTaskInfo -TaskName $name).LastRunTime)" }
    else { Write-Host "Início automático desligado. Para ligar: agendar-faro.ps1 -Ativar" }
    exit
}

foreach ($file in 'faro.env', 'faro-whatsapp.mjs', 'iniciar-faro.ps1') {
    if (!(Test-Path -LiteralPath (Join-Path $dir $file))) { throw "Falta $file em $dir. Instale o conector antes." }
}
# Copia a versão atual do inicializador para a pasta instalada (fora do OneDrive).
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'iniciar-com-windows.ps1') -Destination $dir -Force
$script = Join-Path $dir 'iniciar-com-windows.ps1'
$user = [Security.Principal.WindowsIdentity]::GetCurrent().Name
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -WorkingDirectory $dir `
    -Argument ('-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "' + $script + '"')
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
$trigger.Delay = 'PT1M'
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable `
    -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 5) -MultipleInstances IgnoreNew
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger -Settings $settings -Principal $principal `
    -Description 'Sobe o WA-AKG e o conector do Faro ao entrar no Windows. Envios seguem as travas do Faro.' -Force | Out-Null
Write-Host "Tarefa '$name' criada: começa 1 minuto depois de entrar no Windows."
