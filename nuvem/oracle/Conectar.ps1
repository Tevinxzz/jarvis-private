param(
    [Parameter(Mandatory)][ipaddress]$Endereco,
    [Parameter(Mandatory)][string]$ChavePrivada
)
$ErrorActionPreference = 'Stop'
$arquivo = Get-Item -LiteralPath $ChavePrivada
if ($arquivo.PSIsContainer -or $arquivo.Extension -eq '.pub') { throw 'Selecione a chave SSH privada.' }
ssh.exe -t -o IdentitiesOnly=yes -i $arquivo.FullName "ubuntu@$($Endereco.IPAddressToString)" 'cloud-init status --wait && solar-claude'
if ($LASTEXITCODE -ne 0) { throw 'Confira o acesso SSH e o estado do cloud-init.' }
