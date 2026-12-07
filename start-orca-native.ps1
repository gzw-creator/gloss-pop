$ErrorActionPreference = 'Stop'
$buildRoot = Join-Path $PSScriptRoot '.orca\orca-build'
$electron = Join-Path $buildRoot 'node_modules\electron\dist\electron.exe'
$entry = Join-Path $buildRoot 'out\main\index.js'

if (!(Test-Path -LiteralPath $electron) -or !(Test-Path -LiteralPath $entry)) {
    Write-Error "未找到已构建的原生 Orca（$buildRoot）。请先在 Orca v1.4.290 源码上执行 node native/apply.mjs 并构建。"
    exit 1
}

Start-Process -FilePath $electron -ArgumentList "`"$buildRoot`"" -WorkingDirectory $buildRoot
Write-Host "已启动包含 Gloss Pop 原生 Source 补丁的 Orca 构建。"
