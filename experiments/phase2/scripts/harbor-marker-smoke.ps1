# H1: Harbor + Docker marker smoke (local non-held-out task; not HELDOUT.md IDs).
# Usage: .\experiments\phase2\scripts\harbor-marker-smoke.ps1
$ErrorActionPreference = "Continue"
$Root = Resolve-Path (Join-Path $PSScriptRoot "..\..\..")
$OutDir = Join-Path $Root "experiments\phase2\output\harbor-marker-trial"
$JobsDir = Join-Path $OutDir "jobs"
$TaskPath = Join-Path $Root "harbor\smoke\tasks\harbor-marker-smoke"
$MarkerExt = Join-Path $Root "experiments\phase2\probes\harbor-marker.ts"
$AgentDir = Join-Path $Root "experiments\phase2\harbor_agent"
$HeldOut = Join-Path $Root "harbor\smoke\HELD_OUT_EXCLUDE.txt"
$TaskIdFile = Join-Path $Root "harbor\smoke\TASK_ID.txt"

New-Item -ItemType Directory -Force -Path $OutDir, $JobsDir | Out-Null

$taskName = "copperline/harbor-marker-smoke"
$held = Get-Content $HeldOut | Where-Object { $_ -and $_ -notmatch "^\s*#" }
foreach ($h in $held) {
  if ($taskName -eq $h.Trim()) { throw "Refusing held-out task id: $taskName" }
}
Set-Content -Path $TaskIdFile -Value $taskName -Encoding utf8

Write-Host "== Preflight =="
& (Join-Path $PSScriptRoot "harbor-preflight.ps1")
if ($LASTEXITCODE -ne 0) { throw "preflight failed" }

Write-Host "== Mock OpenAI =="
$mockScript = Join-Path $PSScriptRoot "mock-openai-server.mjs"
$mockOut = Join-Path $OutDir "mock-openai.out.log"
$mockErr = Join-Path $OutDir "mock-openai.err.log"
Get-NetTCPConnection -LocalPort 8765 -ErrorAction SilentlyContinue |
  ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
$mock = Start-Process -FilePath "node" `
  -ArgumentList @("`"$mockScript`"") `
  -WorkingDirectory $Root `
  -PassThru -WindowStyle Hidden `
  -RedirectStandardOutput $mockOut `
  -RedirectStandardError $mockErr
Start-Sleep -Seconds 2
try {
  $health = Invoke-WebRequest -Uri "http://127.0.0.1:8765/health" -UseBasicParsing -TimeoutSec 5
  if ($health.StatusCode -ne 200) { throw "mock health $($health.StatusCode)" }
} catch {
  Stop-Process -Id $mock.Id -Force -ErrorAction SilentlyContinue
  $errTail = if (Test-Path $mockErr) { Get-Content $mockErr -Raw } else { "" }
  throw "mock-openai failed to start: $_`n$errTail"
}

$env:ROUTED_HARBOR_EXTENSIONS = $MarkerExt
$env:OPENAI_API_KEY = "sk-mock-harbor-smoke"
$env:OPENAI_BASE_URL = "http://host.docker.internal:8765/v1"
$prevPy = if ($env:PYTHONPATH) { $env:PYTHONPATH } else { "" }
$env:PYTHONPATH = "$AgentDir;$prevPy"

Write-Host "== Harbor run (marker) =="
$harborArgs = @(
  "--from", "harbor@0.28.0", "harbor", "run",
  "-p", $TaskPath,
  "-a", "routed_pi:RoutedPi",
  "-m", "openai/mock-model",
  "-o", $JobsDir,
  "-n", "1",
  "-k", "1",
  "--agent-setup-timeout-multiplier", "3",
  "--environment-build-timeout-multiplier", "3",
  "--ak", "version=1.8.0",
  "--ak", "skip_install=true",
  "--ak", "model_api=openai-completions",
  "--ak", "max_turns=4",
  "--artifact", "/logs/agent",
  "-y"
)

try {
  & uvx @harborArgs *> (Join-Path $OutDir "harbor-run.log")
  $runExit = $LASTEXITCODE
} finally {
  Stop-Process -Id $mock.Id -Force -ErrorAction SilentlyContinue
}

Write-Host "== Collect marker evidence =="
$markerJsonFiles = @(Get-ChildItem -Path $OutDir -Recurse -Filter "harbor-marker.json" -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName })
$sessionMarkerFiles = @()
Get-ChildItem -Path $JobsDir -Recurse -Include "*.jsonl","pi.txt" -ErrorAction SilentlyContinue | ForEach-Object {
  if (Select-String -Path $_.FullName -Pattern "routed-harness.phase2.marker" -Quiet -ErrorAction SilentlyContinue) {
    $sessionMarkerFiles += $_.FullName
  }
}

$summary = [ordered]@{
  ts = (Get-Date).ToUniversalTime().ToString("o")
  task = $taskName
  harborExit = $runExit
  markerJsonFiles = $markerJsonFiles
  sessionMarkerFiles = $sessionMarkerFiles
  h1Ok = ($markerJsonFiles.Count -gt 0 -or $sessionMarkerFiles.Count -gt 0)
}
$summary | ConvertTo-Json -Depth 5 | Set-Content (Join-Path $OutDir "h1-summary.json") -Encoding utf8
Write-Host ($summary | ConvertTo-Json -Depth 5)

if (-not $summary.h1Ok) {
  Write-Host "H1 FAILED: no harbor-marker.json or session marker entry"
  exit 1
}
Write-Host "H1 OK"
exit 0
