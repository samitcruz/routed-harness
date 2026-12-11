# Harbor + Docker preflight (pins: Harbor 0.28.0, Pi 1.8.0)
# Usage: .\experiments\phase2\scripts\harbor-preflight.ps1
$ErrorActionPreference = "Stop"
$Root = Resolve-Path (Join-Path $PSScriptRoot "..\..\..")
$OutDir = Join-Path $Root "experiments\phase2\output\harbor-preflight"
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

$report = [ordered]@{
  ts = (Get-Date).ToUniversalTime().ToString("o")
  dockerOk = $false
  harborVersion = $null
  schemaHasExtensions = $null
  piVersionPin = "1.8.0"
  harborPin = "0.28.0"
  errors = @()
}

Write-Host "== Docker =="
try {
  $dockerOut = & docker ps 2>&1 | Out-String
  if ($LASTEXITCODE -ne 0) { throw $dockerOut }
  $report.dockerOk = $true
  Write-Host $dockerOut.Trim()
} catch {
  $report.errors += "docker: $_"
  Write-Host "FAIL: Docker daemon not reachable. Start Docker Desktop and retry."
}

Write-Host "== Harbor 0.28.0 =="
try {
  $ver = & uvx --from "harbor@0.28.0" harbor --version 2>&1 | Out-String
  $report.harborVersion = $ver.Trim()
  Write-Host $report.harborVersion
  if ($report.harborVersion -notmatch "0\.28\.0") {
    $report.errors += "unexpected harbor version: $($report.harborVersion)"
  }
} catch {
  $report.errors += "harbor version: $_"
  Write-Host "FAIL: $_"
}

Write-Host "== harbor agent schema pi =="
try {
  $schema = & uvx --from "harbor@0.28.0" harbor agent schema pi 2>&1 | Out-String
  $schemaPath = Join-Path $OutDir "pi-schema.txt"
  Set-Content -Path $schemaPath -Value $schema -Encoding utf8
  $report.schemaHasExtensions = ($schema -match "(?i)extensions")
  Write-Host "Wrote $schemaPath"
  Write-Host "schema mentions 'extensions': $($report.schemaHasExtensions)"
  if ($report.schemaHasExtensions) {
    Write-Host "NOTE: schema text contains 'extensions' substring — inspect file; user kwargs historically lack extensions."
  }
} catch {
  $report.errors += "schema: $_"
  Write-Host "FAIL: $_"
}

$reportPath = Join-Path $OutDir "preflight.json"
$report | ConvertTo-Json -Depth 5 | Set-Content -Path $reportPath -Encoding utf8
Write-Host "Wrote $reportPath"

if (-not $report.dockerOk -or $report.errors.Count -gt 0) {
  Write-Host "PREFLIGHT FAILED"
  exit 1
}
Write-Host "PREFLIGHT OK"
exit 0
