$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$dist = Join-Path $root "release\Trivia Remote $stamp"

New-Item -ItemType Directory -Path $dist | Out-Null

$items = @(
  "HOST QUICK START.txt",
  "README.md",
  "Start Trivia Remote Hidden.vbs",
  "Start Trivia Remote.cmd",
  "Stop Trivia Remote.cmd",
  "package-lock.json",
  "package.json",
  "scripts",
  "src"
)

foreach ($item in $items) {
  $source = Join-Path $root $item
  if (Test-Path $source) {
    Copy-Item -LiteralPath $source -Destination $dist -Recurse
  }
}

Write-Host "Release folder created:"
Write-Host $dist
