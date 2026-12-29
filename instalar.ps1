# Instalador do assistente para Windows. Confere o que falta, baixa as peças opcionais e cria o atalho.
#   .\instalar.ps1              instala
#   .\instalar.ps1 -SoVerificar só mostra o que falta, sem mudar nada
param([switch]$SoVerificar)
$raiz = $PSScriptRoot
function Item($ok, $nome, $como) {
    if ($ok) { Write-Host "  [ok]    $nome" -ForegroundColor Green } else { Write-Host "  [falta] $nome  ->  $como" -ForegroundColor Yellow }
}
Write-Host "`nVerificando..." -ForegroundColor Cyan
$python = Get-Command python -ErrorAction SilentlyContinue
$claude = (Get-Command claude -ErrorAction SilentlyContinue) -or (Test-Path "$HOME\.local\bin\claude.exe")
Item $python "Python" "instale em python.org (marque 'Add to PATH')"
Item $claude "Claude Code (com a SUA conta)" "instale o Claude Code e rode: claude, depois /login"
Item (Test-Path "$raiz\.vozes") "Voz gratuita da Microsoft" "será instalada agora"
if (-not $python) { Write-Host "`nInstale o Python e rode este instalador de novo."; exit 1 }
$temWhisper = (& python -c "import importlib.util as u; print(bool(u.find_spec('faster_whisper')))") -eq "True"
$temJanela = (& python -c "import importlib.util as u; print(bool(u.find_spec('webview')))") -eq "True"
Item $temWhisper "Escuta local (Whisper)" "será instalada agora"
Item $temJanela "Janela própria (pywebview)" "será instalada agora"
if ($SoVerificar) { exit 0 }

Write-Host "`nInstalando..." -ForegroundColor Cyan
if (-not (Test-Path "$raiz\.vozes")) { & python -m pip install --quiet --target "$raiz\.vozes" edge-tts }
if (-not $temWhisper) { & python -m pip install --quiet faster-whisper }
if (-not $temJanela) { & python -m pip install --quiet pywebview }
New-Item -ItemType Directory -Force "$raiz\.estado" | Out-Null
if (-not (Test-Path "$raiz\.env")) { Copy-Item "$raiz\.env.exemplo" "$raiz\.env" -ErrorAction SilentlyContinue }

$atalho = (New-Object -ComObject WScript.Shell).CreateShortcut("$([Environment]::GetFolderPath('Desktop'))\Assistente.lnk")
$atalho.TargetPath = "powershell.exe"
$atalho.Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$raiz\abrir-jarvis.ps1`""
$atalho.WorkingDirectory = $raiz
$atalho.Save()
Write-Host "`nPronto. Abra pelo atalho 'Assistente' na Área de Trabalho." -ForegroundColor Green
