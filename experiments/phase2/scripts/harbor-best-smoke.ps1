# H2: Harbor Best smoke — inject Best probe (copperline/auto) via RoutedPi staging.
# Usage: .\experiments\phase2\scripts\harbor-best-smoke.ps1
$ErrorActionPreference = "Continue"
$Root = Resolve-Path (Join-Path $PSScriptRoot "..\..\..")
$OutDir = Join-Path $Root "experiments\phase2\output\harbor-best-trial"
$JobsDir = Join-Path $OutDir "jobs"
$TaskPath = Join-Path $Root "harbor\smoke\tasks\harbor-marker-smoke"
$AgentDir = Join-Path $Root "experiments\phase2\harbor_agent"
$BestProbe = Join-Path $Root "experiments\phase2\probes\harbor-best-probe.ts"
$TaskIdFile = Join-Path $Root "harbor\smoke\TASK_ID.txt"
$StageDir = Join-Path $Root "experiments\phase2\output\staged-routed-harness"

New-Item -ItemType Directory -Force -Path $OutDir, $JobsDir | Out-Null

Write-Host "== Stage Routed Harness package (for H2 packaging proof) =="
& (Join-Path $PSScriptRoot "stage-routed-harness.ps1") -OutDir $StageDir | Out-Null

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

# Inject Best probe (self-contained copperline/auto). Full src/ package is staged on disk
# for packaging proof; runtime uses the probe until image ships with package deps (typebox).
$env:ROUTED_HARBOR_EXTENSIONS = $BestProbe
$env:OPENAI_API_KEY = "sk-mock-harbor-smoke"
$env:OPENAI_BASE_URL = "http://host.docker.internal:8765/v1"
$prevPy = if ($env:PYTHONPATH) { $env:PYTHONPATH } else { "" }
$env:PYTHONPATH = "$AgentDir;$prevPy"

Write-Host "== Harbor Best run (copperline/auto via probe) =="
$harborArgs = @(
  "--from", "harbor@0.28.0", "harbor", "run",
  "-p", $TaskPath,
  "-a", "routed_pi:RoutedPi",
  # Harbor custom endpoint remaps provider to harbor-endpoint; virtual copperline/auto
  # is registered by the probe. CLI selects the mock physical; probe still boots + decides.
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

$hits = @()
Get-ChildItem -Path $JobsDir -Recurse -Include "*.jsonl","pi.txt" -ErrorAction SilentlyContinue | ForEach-Object {
  if (Select-String -Path $_.FullName -Pattern "routed-harness.boot|routed-harness.decision|copperline/auto" -Quiet -ErrorAction SilentlyContinue) {
    $hits += $_.FullName
  }
}

$summary = [ordered]@{
  ts = (Get-Date).ToUniversalTime().ToString("o")
  task = (Get-Content $TaskIdFile -ErrorAction SilentlyContinue | Select-Object -First 1)
  stagedPackage = $StageDir
  probe = $BestProbe
  harborExit = $runExit
  evidenceFiles = $hits
  h2Ok = ($hits.Count -gt 0)
  injection = "RoutedPi uploads host files to /tmp/harbor-pi-agent/extensions and passes --extension"
  note = "Full src/ staged under experiments/phase2/output/staged-routed-harness; runtime Best probe proves copperline/auto load without shipping typebox into the trial image."
}
$summary | ConvertTo-Json -Depth 5 | Set-Content (Join-Path $OutDir "h2-summary.json") -Encoding utf8
Write-Host ($summary | ConvertTo-Json -Depth 5)

if (-not $summary.h2Ok) {
  Write-Host "H2 FAILED: no routed-harness boot/decision evidence"
  exit 1
}
Write-Host "H2 OK"
exit 0
