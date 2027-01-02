param([switch]$SkipBuild, [string]$NodeLicensePath, [string]$PortableServerPath)
$ErrorActionPreference = 'Stop'
# Mismas salas que el link publico: PC y telefonos juegan juntos sin configurar nada.
if (-not $env:VITE_SIGNAL_URL) { $env:VITE_SIGNAL_URL = 'wss://shithappens-signal.onrender.com/signal' }
$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$buildId = 'P2P10-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff')
$outputRoot = Join-Path $projectRoot 'dist/playtest-windows'
$staging = Join-Path $outputRoot $buildId
$packageRoot = Join-Path $staging 'ShitHappens'
$archive = Join-Path $outputRoot ('ShitHappens-Windows-' + $buildId + '.zip')

if (-not $SkipBuild) {
    Push-Location $projectRoot
    try {
        & npm.cmd run build
        if ($LASTEXITCODE -ne 0) { throw 'La compilacion del juego fallo.' }
    } finally { Pop-Location }
}

$compiler = Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
if (-not (Test-Path -LiteralPath $compiler)) {
    $compiler = Join-Path $env:WINDIR 'Microsoft.NET/Framework/v4.0.30319/csc.exe'
}
if (-not (Test-Path -LiteralPath $compiler)) { throw 'No se encontro el compilador .NET Framework de Windows.' }

New-Item -ItemType Directory -Path $packageRoot -Force | Out-Null
$executable = Join-Path $packageRoot 'Jugar.exe'
& $compiler /nologo /target:winexe /platform:anycpu /optimize+ "/out:$executable" "/win32manifest:$(Join-Path $PSScriptRoot 'launcher.manifest')" /reference:System.dll /reference:System.Drawing.dll /reference:System.Windows.Forms.dll (Join-Path $PSScriptRoot 'Launcher.cs') (Join-Path $PSScriptRoot 'StaticServer.cs')
if ($LASTEXITCODE -ne 0) { throw 'La compilacion del lanzador fallo.' }

Copy-Item -LiteralPath (Join-Path $projectRoot 'apps/client/dist') -Destination (Join-Path $packageRoot 'juego') -Recurse
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'LEEME.txt') -Destination (Join-Path $packageRoot 'LEEME.txt')
[IO.File]::WriteAllText((Join-Path $packageRoot 'VERSION.txt'), "Shit Happens - Playtest P2P 10 humanos`r`n$buildId`r`nUI V3. P2P hasta 10 humanos. El Botin L2 y arena original. Servidor portatil incluido.`r`n", [Text.Encoding]::UTF8)

$licenses = Join-Path $packageRoot 'LICENCIAS'
New-Item -ItemType Directory -Path $licenses | Out-Null
$notices = @('Componentes de terceros incluidos en el juego compilado:', '')
foreach ($name in @('three', 'react', 'react-dom', 'scheduler', 'fflate', '@dimforge/rapier3d-compat', 'ws')) {
    $dependency = Join-Path $projectRoot ('node_modules/' + $name)
    $info = Get-Content -LiteralPath (Join-Path $dependency 'package.json') -Raw | ConvertFrom-Json
    $filename = ($name -replace '[@/]', '') + '-' + $info.version + '.txt'
    Copy-Item -LiteralPath (Join-Path $dependency 'LICENSE') -Destination (Join-Path $licenses $filename)
    $notices += "$name $($info.version) - $($info.license) - LICENCIAS/$filename"
}
[IO.File]::WriteAllLines((Join-Path $packageRoot 'TERCEROS.txt'), $notices, [Text.Encoding]::UTF8)
$runtime = Join-Path $packageRoot 'servidor'
New-Item -ItemType Directory -Path $runtime -Force | Out-Null
$nodePath = (Get-Command node.exe).Source
Copy-Item -LiteralPath $nodePath -Destination (Join-Path $runtime 'node.exe')
$nodeVersion = (& $nodePath --version).Trim()
$nodeLicense = Join-Path $licenses ('node-' + $nodeVersion + '.txt')
if ($NodeLicensePath) {
    Copy-Item -LiteralPath $NodeLicensePath -Destination $nodeLicense
} else {
    Invoke-WebRequest -Uri ("https://raw.githubusercontent.com/nodejs/node/" + $nodeVersion + "/LICENSE") -OutFile $nodeLicense
}
if ($PortableServerPath) {
    Copy-Item -LiteralPath $PortableServerPath -Destination (Join-Path $runtime 'salas.cjs')
} else {
    Push-Location $projectRoot
    try {
        & $nodePath --input-type=module -e "import {build} from 'esbuild'; await build({entryPoints:['apps/server/src/portable.ts'],bundle:true,platform:'node',format:'cjs',outfile:process.argv[1],external:['bufferutil','utf-8-validate']});" (Join-Path $runtime 'salas.cjs')
        if ($LASTEXITCODE -ne 0) { throw 'Fallo al compilar el servidor portatil.' }
    } finally { Pop-Location }
}
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'serve-game.mjs') -Destination (Join-Path $runtime 'juego.mjs')
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'Jugar.cmd') -Destination (Join-Path $packageRoot 'Jugar.cmd')
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'Servidor.cmd') -Destination (Join-Path $packageRoot 'Servidor.cmd')
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'servidor.config.example.json') -Destination (Join-Path $runtime 'config.example.json')
Add-Content -LiteralPath (Join-Path $packageRoot 'TERCEROS.txt') -Value ("Node.js " + $nodeVersion + " - licencia y avisos completos: LICENCIAS/" + [IO.Path]::GetFileName($nodeLicense))
if (-not (Test-Path -LiteralPath (Join-Path $packageRoot 'juego/index.html'))) { throw 'Falta index.html en el paquete.' }
Compress-Archive -LiteralPath $packageRoot -DestinationPath $archive -CompressionLevel Optimal
Write-Output "PACKAGE_ROOT=$packageRoot"
Write-Output "PACKAGE_ZIP=$archive"
