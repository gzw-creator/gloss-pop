$ErrorActionPreference = 'Stop'
$runtime = Join-Path $PSScriptRoot '.orca'
$python = Join-Path $runtime 'libre-env/Scripts/python.exe'
$server = Join-Path $runtime 'libre-env/Scripts/libretranslate.exe'

if (!(Test-Path -LiteralPath $python)) {
    python -m venv (Join-Path $runtime 'libre-env')
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
if (!(Test-Path -LiteralPath $server)) {
    & $python -m pip install libretranslate
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

$env:XDG_DATA_HOME = Join-Path $runtime 'translate-data'
$env:XDG_CACHE_HOME = Join-Path $runtime 'translate-cache'
& $python -c "import logging; from libretranslate.main import main; logging.getLogger('argostranslate.utils').setLevel(logging.WARNING); main()" --host 127.0.0.1 --port 5000 --load-only en,zh
exit $LASTEXITCODE
