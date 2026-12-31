param([Parameter(Mandatory = $true)][string]$ArchivePath)
$ErrorActionPreference = 'Stop'
$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$verifyRoot = Join-Path $projectRoot ('dist/verificacion con espacios/' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff'))
New-Item -ItemType Directory -Path $verifyRoot -Force | Out-Null
Expand-Archive -LiteralPath $ArchivePath -DestinationPath $verifyRoot
$launcher = Join-Path $verifyRoot 'ShitHappens/Jugar.exe'
$status = Join-Path $verifyRoot 'servidor.txt'
$process = Start-Process -FilePath $launcher -ArgumentList @('--headless', "`"$status`"") -WindowStyle Hidden -PassThru
try {
    $deadline = (Get-Date).AddSeconds(15)
    while (-not (Test-Path -LiteralPath $status)) {
        if ($process.HasExited) { throw 'El lanzador se cerro antes de iniciar.' }
        if ((Get-Date) -gt $deadline) { throw 'El lanzador no inicio a tiempo.' }
        Start-Sleep -Milliseconds 100
    }
    $address = (Get-Content -LiteralPath $status -Raw).Trim()
    if ($address -notmatch '^http://127\.0\.0\.1:\d+/$') { throw 'Direccion inesperada del lanzador.' }
    Push-Location $projectRoot
    try {
        & node (Join-Path $PSScriptRoot 'check-package.mjs') $address (Join-Path $verifyRoot 'paquete.png')
        if ($LASTEXITCODE -ne 0) { throw 'La verificacion del paquete fallo.' }
    } finally { Pop-Location }
    Write-Output "VERIFIED_ARCHIVE=$ArchivePath"
    Write-Output "VERIFY_ROOT=$verifyRoot"
} finally {
    [IO.File]::WriteAllText($status + '.stop', 'stop')
    if (-not $process.WaitForExit(5000)) { Stop-Process -Id $process.Id }
}
