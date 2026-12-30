$ErrorActionPreference = 'Stop'
$exe = & (Join-Path $PSScriptRoot 'build.ps1') -ProfileName debug

# Run in this console so Ctrl+C reaches the server.
& $exe
exit $LASTEXITCODE
