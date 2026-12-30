param(
    [ValidateSet('release', 'debug')]
    [string]$ProfileName = 'release'
)

$ErrorActionPreference = 'Stop'
$src = Split-Path -Parent $PSScriptRoot
$frontend = Join-Path $src 'frontend'
$server = Join-Path $src 'server'

Push-Location -LiteralPath $frontend
try {
    npm.cmd ci --prefer-offline --no-audit --no-fund | Out-Host
    if ($LASTEXITCODE -ne 0) { throw 'Failed to install frontend dependencies.' }

    npm.cmd run build | Out-Host
    if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed.' }
} finally {
    Pop-Location
}

Push-Location -LiteralPath $server
try {
    $options = @('build', '--locked')
    if ($ProfileName -eq 'release') { $options += '--release' }
    cargo @options | Out-Host
    if ($LASTEXITCODE -ne 0) { throw 'Rust build failed.' }

    $metadata = cargo metadata --no-deps --format-version 1 --locked
    if ($LASTEXITCODE -ne 0) { throw 'Cannot locate Cargo output.' }
    $output = Join-Path ($metadata | ConvertFrom-Json).target_directory $ProfileName
} finally {
    Pop-Location
}

$exe = Join-Path $output 'buckyos-terminal.exe'
if ($ProfileName -eq 'release') {
    $output = Join-Path (Split-Path -Parent $src) 'dist'
    New-Item -ItemType Directory -Force -Path $output | Out-Null
    if ((Get-Item -LiteralPath $output).Attributes -band [IO.FileAttributes]::ReparsePoint) {
        throw "Refusing to publish to a link: $output"
    }
    Copy-Item -LiteralPath $exe -Destination $output -Force
}

# Only the generated static directory is replaced. Keep Cargo's other files intact.
$static = Join-Path $output 'static'
if (Test-Path -LiteralPath $static) {
    $existing = Get-Item -LiteralPath $static -Force
    if (!$existing.PSIsContainer -or ($existing.Attributes -band [IO.FileAttributes]::ReparsePoint) -or
        $existing.FullName -ne [IO.Path]::GetFullPath($static)) {
        throw "Refusing to replace unexpected path: $static"
    }
    Remove-Item -LiteralPath $existing.FullName -Recurse -Force
}
Copy-Item -LiteralPath (Join-Path $frontend 'dist') -Destination $static -Recurse
Join-Path $output 'buckyos-terminal.exe'
