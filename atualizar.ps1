param(
    [Parameter(Mandatory=$true)][string]$Pasta,
    [Parameter(Mandatory=$true)][string]$RaizApp,
    [Parameter(Mandatory=$true)][int]$PidApp
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Net.Http
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
[Windows.Forms.Application]::EnableVisualStyles()

$oferta = Get-Content -LiteralPath (Join-Path $Pasta 'oferta.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$msi = Join-Path $Pasta 'atualizacao.msi'
$sinal = Join-Path $Pasta 'fechar.flag'
$script:fase = 'oferta'
$script:codigo = 0
$script:fechouApp = $false
$script:cliente = $null
$script:resposta = $null
$script:arquivo = $null
$script:fluxo = $null
$script:tarefa = $null
$script:processo = $null
$script:recebido = 0L
$script:total = 0L
$script:inicioEspera = $null
$script:buffer = New-Object byte[] 1048576

$form = New-Object Windows.Forms.Form
$form.Text = 'Atualizações do JARVIS'
$form.StartPosition = 'CenterScreen'
$form.Size = New-Object Drawing.Size(570, 410)
$form.MinimumSize = $form.Size
$form.MaximumSize = $form.Size
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false
$form.BackColor = [Drawing.Color]::FromArgb(15, 24, 36)
$form.ForeColor = [Drawing.Color]::FromArgb(230, 242, 252)
$form.Font = New-Object Drawing.Font('Segoe UI', 10)

$titulo = New-Object Windows.Forms.Label
$titulo.Location = New-Object Drawing.Point(24, 20)
$titulo.Size = New-Object Drawing.Size(510, 36)
$titulo.Font = New-Object Drawing.Font('Segoe UI', 18, [Drawing.FontStyle]::Bold)
$titulo.Text = "Atualização $($oferta.versao)"
$form.Controls.Add($titulo)
$descricao = New-Object Windows.Forms.Label
$descricao.Location = New-Object Drawing.Point(26, 65)
$descricao.Size = New-Object Drawing.Size(505, 44)
$descricao.Text = 'Uma nova versão está disponível. Você pode instalar agora ou deixar para depois.'
$form.Controls.Add($descricao)
$notas = New-Object Windows.Forms.TextBox
$notas.Location = New-Object Drawing.Point(26, 115)
$notas.Size = New-Object Drawing.Size(505, 155)
$notas.Multiline = $true
$notas.ReadOnly = $true
$notas.ScrollBars = 'Vertical'
$notas.BackColor = [Drawing.Color]::FromArgb(23, 36, 51)
$notas.ForeColor = $form.ForeColor
$notas.BorderStyle = 'FixedSingle'
$notas.Text = (($oferta.notas | ForEach-Object { '• ' + [string]$_ }) -join [Environment]::NewLine)
$form.Controls.Add($notas)
$barra = New-Object Windows.Forms.ProgressBar
$barra.Location = New-Object Drawing.Point(26, 281)
$barra.Size = New-Object Drawing.Size(505, 12)
$barra.Visible = $false
$form.Controls.Add($barra)
$instalar = New-Object Windows.Forms.Button
$instalar.Location = New-Object Drawing.Point(309, 310)
$instalar.Size = New-Object Drawing.Size(222, 40)
$instalar.Text = 'Instalar atualização'
$instalar.BackColor = [Drawing.Color]::FromArgb(100, 216, 241)
$instalar.ForeColor = [Drawing.Color]::FromArgb(10, 24, 34)
$instalar.FlatStyle = 'Flat'
$form.Controls.Add($instalar)
$depois = New-Object Windows.Forms.Button
$depois.Location = New-Object Drawing.Point(178, 310)
$depois.Size = New-Object Drawing.Size(120, 40)
$depois.Text = 'Mais tarde'
$form.Controls.Add($depois)
$form.AcceptButton = $instalar
$form.CancelButton = $depois

function Abrir-Jarvis {
    $python = Join-Path $RaizApp 'runtime\pythonw.exe'
    $app = Join-Path $RaizApp 'app_janela.py'
    if ((Test-Path -LiteralPath $python) -and (Test-Path -LiteralPath $app)) {
        Start-Process -FilePath $python -ArgumentList ('"' + $app + '"') -WorkingDirectory $RaizApp
    }
}
function Falhou([string]$mensagem) {
    $script:fase = 'erro'
    $titulo.Text = 'Não foi possível atualizar'
    $descricao.Text = $mensagem
    $barra.Visible = $false
    $depois.Visible = $false
    $instalar.Enabled = $true
    $instalar.Text = 'Fechar'
    $form.ControlBox = $true
}
function Concluir([bool]$reiniciar) {
    $script:fase = 'concluido'
    $titulo.Text = "JARVIS $($oferta.versao) instalado"
    $descricao.Text = 'Confira o que chegou nesta atualização.'
    if ($reiniciar) { $descricao.Text += ' O Windows pode solicitar reinicialização.' }
    $barra.Visible = $false
    $depois.Visible = $false
    $instalar.Text = 'Abrir JARVIS'
    $instalar.Enabled = $true
    $form.ControlBox = $true
}
$instalar.Add_Click({
    if ($script:fase -eq 'oferta') {
        try {
            $script:cliente = New-Object Net.Http.HttpClient
            $script:cliente.Timeout = [TimeSpan]::FromMinutes(30)
            $script:tarefa = $script:cliente.GetAsync([string]$oferta.msi, [Net.Http.HttpCompletionOption]::ResponseHeadersRead)
            $script:fase = 'cabecalho'
            $titulo.Text = 'Baixando atualização'
            $descricao.Text = 'O JARVIS continua aberto durante o download.'
            $barra.Visible = $true
            $barra.Style = 'Marquee'
            $instalar.Enabled = $false
            $depois.Visible = $false
            $form.ControlBox = $false
        } catch { Falhou 'Falha ao iniciar o download. Tente novamente mais tarde.' }
    } elseif ($script:fase -eq 'concluido') {
        Abrir-Jarvis
        $script:codigo = 0
        $form.Close()
    } elseif ($script:fase -eq 'erro') {
        if ($script:fechouApp) { Abrir-Jarvis }
        $script:codigo = 1
        $form.Close()
    }
})
$depois.Add_Click({
    if ($script:fase -eq 'oferta') { $script:codigo = 10; $form.Close() }
})
$form.Add_FormClosing({
    if ($script:fase -in @('cabecalho','baixando','aguardando','instalando')) {
        $_.Cancel = $true
    } elseif ($script:fase -eq 'oferta') {
        $script:codigo = 10
    } elseif (($script:fase -eq 'erro') -and $script:fechouApp) {
        Abrir-Jarvis
        $script:fechouApp = $false
    }
})

$timer = New-Object Windows.Forms.Timer
$timer.Interval = 50
$timer.Add_Tick({
    try {
        if ($script:fase -eq 'cabecalho' -and $script:tarefa.IsCompleted) {
            $script:resposta = $script:tarefa.GetAwaiter().GetResult()
            $script:resposta.EnsureSuccessStatusCode() | Out-Null
            $script:total = [long]$script:resposta.Content.Headers.ContentLength
            $script:fluxo = $script:resposta.Content.ReadAsStreamAsync().GetAwaiter().GetResult()
            $script:arquivo = [IO.File]::Open($msi, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write)
            if ($script:total -gt 0) { $barra.Style = 'Continuous'; $barra.Value = 0 }
            $script:tarefa = $script:fluxo.ReadAsync($script:buffer, 0, $script:buffer.Length)
            $script:fase = 'baixando'
        } elseif ($script:fase -eq 'baixando' -and $script:tarefa.IsCompleted) {
            $n = $script:tarefa.GetAwaiter().GetResult()
            if ($n -gt 0) {
                $script:arquivo.Write($script:buffer, 0, $n)
                $script:recebido += $n
                if ($script:total -gt 0) {
                    $pct = [int][Math]::Min(100, 100.0 * $script:recebido / $script:total)
                    $barra.Value = $pct
                    $descricao.Text = "Download: $pct%. O JARVIS continua aberto."
                }
                $script:tarefa = $script:fluxo.ReadAsync($script:buffer, 0, $script:buffer.Length)
            } else {
                $script:arquivo.Dispose(); $script:arquivo = $null
                $script:fluxo.Dispose(); $script:fluxo = $null
                $hash = (Get-FileHash -LiteralPath $msi -Algorithm SHA256).Hash.ToLowerInvariant()
                if ($hash -ne ([string]$oferta.sha256).ToLowerInvariant()) { throw 'Hash incorreto' }
                [IO.File]::WriteAllText($sinal, 'fechar')
                $script:fechouApp = $true
                $script:inicioEspera = [DateTime]::UtcNow
                $script:fase = 'aguardando'
                $titulo.Text = 'Preparando instalação'
                $descricao.Text = 'Download verificado. Fechando o JARVIS para instalar.'
                $barra.Style = 'Marquee'
            }
        } elseif ($script:fase -eq 'aguardando') {
            $pai = Get-Process -Id $PidApp -ErrorAction SilentlyContinue
            if (-not $pai) {
                $script:processo = Start-Process -FilePath 'msiexec.exe' -ArgumentList ('/i "' + $msi + '" /qn /norestart') -PassThru -WindowStyle Hidden
                $script:fase = 'instalando'
                $titulo.Text = 'Instalando atualização'
                $descricao.Text = 'Aguarde a conclusão. Não desligue o computador.'
            } elseif (([DateTime]::UtcNow - $script:inicioEspera).TotalSeconds -gt 90) {
                throw 'JARVIS não encerrou'
            }
        } elseif ($script:fase -eq 'instalando' -and $script:processo.HasExited) {
            if ($script:processo.ExitCode -notin @(0,3010)) { throw "MSI: $($script:processo.ExitCode)" }
            Concluir ($script:processo.ExitCode -eq 3010)
        }
    } catch {
        Falhou 'A instalação não foi concluída. Confira a conexão e tente novamente.'
    }
})
$timer.Start()
try { $form.ShowDialog() | Out-Null }
finally {
    $timer.Stop(); $timer.Dispose()
    if ($script:arquivo) { $script:arquivo.Dispose() }
    if ($script:fluxo) { $script:fluxo.Dispose() }
    if ($script:resposta) { $script:resposta.Dispose() }
    if ($script:cliente) { $script:cliente.Dispose() }
    if (Test-Path -LiteralPath $msi) { Remove-Item -LiteralPath $msi -Force -ErrorAction SilentlyContinue }
    $form.Dispose()
}
exit $script:codigo
