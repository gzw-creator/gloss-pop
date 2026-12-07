param(
    [string]$Approve = ''
)

$ErrorActionPreference = 'Stop'
$pluginDir = $PSScriptRoot
$orcaCmd = Get-Command orca -ErrorAction SilentlyContinue

if (-not $orcaCmd) {
    $candidates = @(
        (Join-Path $env:LOCALAPPDATA 'Programs\orca\resources\bin\orca.exe'),
        (Join-Path $env:LOCALAPPDATA 'Programs\orca\resources\app.asar.unpacked\out\cli\orca.exe')
    )
    $found = $candidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
    if (-not $found) {
        Write-Host "未在 PATH 中找到 orca CLI。" -ForegroundColor Yellow
        Write-Host "请在 Orca 设置 → 插件 → 开发目录 中直接添加本目录：$pluginDir"
        exit 1
    }
    $orcaBin = $found
} else {
    $orcaBin = $orcaCmd.Source
}

$argsList = @('plugin', 'install', $pluginDir)
if ($Approve) {
    $argsList += @('--approve', $Approve)
}

Write-Host "正在安装 Gloss Pop 插件（$pluginDir）..."
& $orcaBin @argsList
$code = $LASTEXITCODE
if ($code -eq 3) {
    Write-Host ""
    Write-Host "Orca 需要你确认插件权限。请复制上方提示中的 --approve <fingerprint> 参数重新运行：" -ForegroundColor Cyan
    Write-Host "  powershell -NoProfile -File .\install.ps1 -Approve <fingerprint>"
}
exit $code
