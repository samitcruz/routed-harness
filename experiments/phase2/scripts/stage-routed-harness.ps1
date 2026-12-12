# Stage Routed Harness into a host staging dir for Harbor upload (extensions layout).
# Usage: .\experiments\phase2\scripts\stage-routed-harness.ps1 [-OutDir path]
param(
  [string]$OutDir = ""
)
$ErrorActionPreference = "Stop"
$Root = Resolve-Path (Join-Path $PSScriptRoot "..\..\..")
if (-not $OutDir) {
  $OutDir = Join-Path $Root "experiments\phase2\output\staged-routed-harness"
}
$ExtDir = Join-Path $OutDir "extensions\routed-harness"
if (Test-Path $OutDir) { Remove-Item -Recurse -Force $OutDir }
New-Item -ItemType Directory -Force -Path $ExtDir | Out-Null

Copy-Item -Recurse (Join-Path $Root "src") (Join-Path $ExtDir "src")
Copy-Item -Recurse (Join-Path $Root "config") (Join-Path $ExtDir "config")
if (Test-Path (Join-Path $Root "agents")) {
  Copy-Item -Recurse (Join-Path $Root "agents") (Join-Path $ExtDir "agents")
}
Copy-Item (Join-Path $Root "package.json") (Join-Path $ExtDir "package.json")

# Note: do not stage node_modules — per-file Harbor upload of typebox stalled trials.
# route_subtask uses plain JSON Schema (no typebox runtime dep in the trial image).

# Flat entry the Harbor agent can --extension
$entry = Join-Path $ExtDir "index.ts"
@"
/** Staged Routed Harness entry for Harbor Best / live smoke. */
export { default } from "./src/index.ts";
"@ | Set-Content -Path $entry -Encoding utf8

Write-Host "Staged to $ExtDir"
Write-Host "ENTRY=$entry"
Write-Host "PACKAGE=$ExtDir"
$ExtDir

