# Cria a tarefa agendada "JARVIS": abre o JARVIS como administrador,
# minimizado, toda vez que voce entra no Windows. Rode como administrador.
# Para remover:  Unregister-ScheduledTask -TaskName JARVIS -Confirm:$false
$raiz = Split-Path -Parent $MyInvocation.MyCommand.Path
$usuario = "$env:USERDOMAIN\$env:USERNAME"
$acao = New-ScheduledTaskAction -Execute "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" `
    -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$raiz\abrir-jarvis.ps1`" -Minimizado" `
    -WorkingDirectory $raiz
$gatilho = New-ScheduledTaskTrigger -AtLogOn -User $usuario
$gatilho.Delay = "PT20S"   # espera 20 s a internet e o audio ligarem
$quem = New-ScheduledTaskPrincipal -UserId $usuario -LogonType Interactive -RunLevel Highest
$ajustes = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
    -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName "JARVIS" -Action $acao -Trigger $gatilho -Principal $quem -Settings $ajustes `
    -Description "Abre o JARVIS ao entrar no Windows" -Force | Out-Null
"Tarefa JARVIS criada." | Out-File -Encoding utf8 (Join-Path $raiz ".estado\tarefa.txt")
