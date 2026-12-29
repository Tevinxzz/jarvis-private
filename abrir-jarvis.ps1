# Abre o JARVIS como um app: liga o servidor escondido, abre a esfera numa
# janela propria do Chrome (sem abas nem barra de endereco) e desliga o
# servidor quando a janela fecha. Use -Minimizado pra abrir ja minimizado.
param([switch]$Minimizado)
$ErrorActionPreference = "Stop"
$raiz   = Split-Path -Parent $MyInvocation.MyCommand.Path
$porta  = 8790
$url    = "http://localhost:$porta"
$estado = Join-Path $raiz ".estado"
New-Item -ItemType Directory -Force $estado | Out-Null

function Test-Porta {
    try { $c = New-Object Net.Sockets.TcpClient; $c.Connect("127.0.0.1", $porta); $c.Close(); return $true }
    catch { return $false }
}

$servidor = $null
if (-not (Test-Porta)) {
    $env:PYTHONIOENCODING = "utf-8"
    $env:PYTHONUNBUFFERED = "1"
    $python = (Get-Command python -ErrorAction SilentlyContinue).Source
    if (-not $python) { $python = (Get-Command py).Source }
    $servidor = Start-Process -FilePath $python -ArgumentList "`"$raiz\server.py`"", "--sem-abrir" `
        -WorkingDirectory $raiz -WindowStyle Hidden -PassThru `
        -RedirectStandardOutput (Join-Path $estado "app.log") -RedirectStandardError (Join-Path $estado "app-erros.log")
    $limite = (Get-Date).AddSeconds(30)
    while (-not (Test-Porta)) {
        if ($servidor.HasExited -or (Get-Date) -gt $limite) {
            Add-Type -AssemblyName PresentationFramework
            [System.Windows.MessageBox]::Show("O JARVIS nao ligou. Veja $estado\app-erros.log", "JARVIS") | Out-Null
            exit 1
        }
        Start-Sleep -Milliseconds 300
    }
}

$navegadores = @(
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
    "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
)
$nav = $navegadores | Where-Object { Test-Path $_ } | Select-Object -First 1
$perfil = Join-Path $estado "janela"   # perfil separado: guarda a permissao do microfone
$opcoes = @("--app=$url", "--user-data-dir=`"$perfil`"", "--window-size=900,900",
          "--autoplay-policy=no-user-gesture-required", "--no-first-run", "--no-default-browser-check",
          # continua escutando com a janela minimizada ou atras de outras
          "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
          "--disable-backgrounding-occluded-windows")
if ($Minimizado) { $opcoes += "--start-minimized" }
Start-Process -FilePath $nav -ArgumentList $opcoes | Out-Null

# O Chrome pode continuar vivo escondido depois que a janela fecha, entao vigia a
# janela pelo titulo: abriu, e depois ficou 4 s sem nenhuma janela JARVIS = fechou.
function Test-Janela { [bool](Get-Process chrome, msedge -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -like "JARVIS*" }) }
$limite = (Get-Date).AddSeconds(30)
while (-not (Test-Janela) -and (Get-Date) -lt $limite) { Start-Sleep -Milliseconds 500 }
$sumiu = 0
while ($sumiu -lt 4) {
    Start-Sleep 1
    if (Test-Janela) { $sumiu = 0 } else { $sumiu++ }
}

# Janela fechada: desliga o servidor (e o Claude que ele abriu) e o Chrome escondido do JARVIS
$dono = Get-NetTCPConnection -LocalPort $porta -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty OwningProcess
# Com o acesso do iPhone ligado (senha no .env), o servidor continua no ar sem a janela.
$celular = Select-String -Path (Join-Path $raiz ".env") -Pattern '^JARVIS_CELULAR_SENHA=.{12,}' -Quiet
if ($dono -and -not $celular) { & taskkill.exe /PID $dono /T /F | Out-Null }
Get-CimInstance Win32_Process -Filter "name='chrome.exe' or name='msedge.exe'" |
    Where-Object { $_.CommandLine -like "*$perfil*" } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
