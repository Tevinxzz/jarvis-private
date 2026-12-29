function Abrir-Jarvis {
    $python = Join-Path $RaizApp 'runtime\pythonw.exe'
    $app = Join-Path $RaizApp 'app_janela.pyc'
    $aberto = Get-CimInstance Win32_Process -Filter "Name = 'pythonw.exe'" -ErrorAction SilentlyContinue |
        Where-Object { $_.CommandLine -and $_.CommandLine.IndexOf($app, [StringComparison]::OrdinalIgnoreCase) -ge 0 }
    if (-not $aberto -and (Test-Path -LiteralPath $app)) {
        Start-Process -FilePath $python -ArgumentList ('"' + $app + '"') -WorkingDirectory $RaizApp
    }
}
function Falhou {
    $script:fase = 'erro'
    $titulo.Text = 'Não foi possível atualizar'
    $descricao.Text = 'Confira a conexão e tente novamente. O download parcial será reaproveitado quando possível.'
    $barra.Visible = $false
    $instalar.Text = 'Fechar'; $instalar.Enabled = $true
    $form.ControlBox = $true
}
$cache = Join-Path $env:LOCALAPPDATA 'JARVIS\update-cache'
$destino = Join-Path (Join-Path $cache ([string]$oferta.sha256)) 'atualizacao.msi'
$progresso = Join-Path $Pasta 'progresso.json'
$instalar.Add_Click({
    try {
        if ($script:fase -eq 'oferta') {
            $baseAtual = (Get-Content -LiteralPath (Join-Path $RaizApp 'VERSAO.txt') -Raw).Trim()
            $script:incremental = $oferta.delta -and $oferta.delta.base -eq $baseAtual -and (Test-Path (Join-Path $RaizApp 'aplicar_incremental.pyc'))
            $entradaDownload = Join-Path $Pasta 'oferta.json'
            if ($script:incremental) {
                $entradaDownload = Join-Path $Pasta 'delta.json'
                @{msi=$oferta.delta.url;sha256=$oferta.delta.sha256} | ConvertTo-Json | Set-Content -LiteralPath $entradaDownload -Encoding UTF8
                $destino = Join-Path (Join-Path $cache ([string]$oferta.delta.sha256)) 'atualizacao.msi'
                $script:destinoDelta = $destino
            }
            $helper = Join-Path $RaizApp 'baixar_atualizacao.pyc'
            $python = Join-Path $RaizApp 'runtime\python.exe'
            $argsDownload = '"' + $helper + '" "' + $entradaDownload + '" "' + $cache + '" "' + $progresso + '"'
            $script:processo = Start-Process -FilePath $python -ArgumentList $argsDownload -WindowStyle Hidden -PassThru
            $script:fase = 'baixando'
            $titulo.Text = 'Baixando atualização'
            $descricao.Text = 'O JARVIS continua aberto durante o download.'
            $barra.Visible = $true; $barra.Style = 'Marquee'
            $instalar.Enabled = $false; $depois.Visible = $false; $form.ControlBox = $false
        } elseif ($script:fase -eq 'concluido') {
            Abrir-Jarvis; $script:codigo = 0; $form.Close()
        } elseif ($script:fase -eq 'erro') {
            if ($script:fechouApp) { Abrir-Jarvis }
            $script:codigo = 1; $form.Close()
        }
    } catch { Falhou }
})
$depois.Add_Click({ if ($script:fase -eq 'oferta') { $script:codigo = 10; $form.Close() } })
$form.Add_FormClosing({
    if ($script:fase -in @('baixando','aguardando','instalando')) { $_.Cancel = $true }
    elseif ($script:fase -eq 'oferta') { $script:codigo = 10 }
    elseif ($script:fase -eq 'erro' -and $script:fechouApp) { Abrir-Jarvis; $script:fechouApp = $false }
})
$timer = New-Object Windows.Forms.Timer
$timer.Interval = 250
$timer.Add_Tick({
    try {
        if ($script:fase -eq 'baixando') {
            if (Test-Path -LiteralPath $progresso) {
                try {
                    $p = Get-Content -LiteralPath $progresso -Raw -Encoding UTF8 | ConvertFrom-Json
                    if ($p.total -gt 0) {
                        $barra.Style = 'Continuous'
                        $pct = [int][Math]::Min(100, 100.0 * $p.recebido / $p.total)
                        $barra.Value = $pct
                        $descricao.Text = "Download: $pct%. O JARVIS continua aberto."
                    }
                } catch {}
            }
            if ($script:processo.HasExited) {
                if ($script:incremental) { $destino = $script:destinoDelta }
                if ($script:processo.ExitCode -ne 0 -or -not (Test-Path -LiteralPath $destino)) { throw 'Download falhou' }
                [IO.File]::WriteAllText($sinal, 'fechar')
                $script:fechouApp = $true; $script:inicioEspera = [DateTime]::UtcNow
                $script:fase = 'aguardando'
                $titulo.Text = 'Preparando instalação'
                $descricao.Text = 'Download verificado. Fechando o JARVIS.'
                $barra.Style = 'Marquee'
            }
        } elseif ($script:fase -eq 'aguardando') {
            if (-not (Get-Process -Id $PidApp -ErrorAction SilentlyContinue)) {
                if ($script:incremental) {
                    $destino = $script:destinoDelta
                    $python = Join-Path $RaizApp 'runtime\python.exe'
                    $helper = Join-Path $RaizApp 'aplicar_incremental.pyc'
                    $baseAtual = (Get-Content -LiteralPath (Join-Path $RaizApp 'VERSAO.txt') -Raw).Trim()
                    $argsDelta = '"' + $helper + '" "' + $RaizApp + '" "' + $destino + '" ' + $baseAtual + ' ' + $oferta.versao
                    $script:processo = Start-Process $python -ArgumentList $argsDelta -PassThru -WindowStyle Hidden
                } else {
                    $script:processo = Start-Process msiexec.exe -ArgumentList ('/i "' + $destino + '" /qn /norestart') -PassThru -WindowStyle Hidden
                }
                $script:fase = 'instalando'; $titulo.Text = 'Instalando atualização'
                $descricao.Text = 'Aguarde a conclusão. Não desligue o computador.'
            } elseif (([DateTime]::UtcNow - $script:inicioEspera).TotalSeconds -gt 90) { throw 'JARVIS não encerrou' }
        } elseif ($script:fase -eq 'instalando' -and $script:processo.HasExited) {
            if ($script:processo.ExitCode -notin @(0,3010)) { throw 'MSI falhou' }
            $script:fase = 'concluido'
            $titulo.Text = "JARVIS $($oferta.versao) instalado"
            $descricao.Text = 'Confira o que chegou nesta atualização.'
            if ($script:processo.ExitCode -eq 3010) { $descricao.Text += ' O Windows pode solicitar reinicialização.' }
            $barra.Visible = $false; $depois.Visible = $false
            $instalar.Text = 'Abrir JARVIS'; $instalar.Enabled = $true; $form.ControlBox = $true
            Remove-Item -LiteralPath $destino -Force -ErrorAction SilentlyContinue
        }
    } catch { Falhou }
})
$timer.Start()
try { $form.ShowDialog() | Out-Null }
finally { $timer.Stop(); $timer.Dispose(); $form.Dispose() }
exit $script:codigo
