# Live Harbor Best smoke — real API keys + full staged Routed Harness (free-tier: max_turns≤3).
# Usage (from repo root):
#   . .\scripts\use-env.ps1
#   .\experiments\phase2\scripts\harbor-live-smoke.ps1
$ErrorActionPreference = "Continue"
$Root = Resolve-Path (Join-Path $PSScriptRoot "..\..\..")
$OutDir = Join-Path $Root "experiments\phase2\output\harbor-live-smoke"
$JobsDir = Join-Path $OutDir "jobs"
$TaskPath = Join-Path $Root "harbor\smoke\tasks\harbor-marker-smoke"
$AgentDir = Join-Path $Root "experiments\phase2\harbor_agent"
$TaskIdFile = Join-Path $Root "harbor\smoke\TASK_ID.txt"
$StageDir = Join-Path $Root "experiments\phase2\output\staged-routed-harness"
$UseEnv = Join-Path $Root "scripts\use-env.ps1"

New-Item -ItemType Directory -Force -Path $OutDir, $JobsDir | Out-Null

if (Test-Path $UseEnv) {
  . $UseEnv
}

foreach ($k in @("GEMINI_API_KEY", "ANTHROPIC_API_KEY", "OPENAI_API_KEY")) {
  $v = [Environment]::GetEnvironmentVariable($k)
  if (-not $v -or $v -like "REPLACE_*") {
    Write-Error "Missing $k in environment. Run . .\scripts\use-env.ps1 after filling .env"
  }
}

# Avoid mock endpoint leaking from prior smoke runs
Remove-Item Env:OPENAI_BASE_URL -ErrorAction SilentlyContinue

Write-Host "== Stage Routed Harness (with typebox) =="
$stagedPkg = & (Join-Path $PSScriptRoot "stage-routed-harness.ps1") -OutDir $StageDir |
  Select-Object -Last 1
$stagedPkg = "$stagedPkg".Trim()
if (-not (Test-Path $stagedPkg)) {
  Write-Error "Staging failed: $stagedPkg"
}

$env:ROUTED_HARBOR_EXTENSIONS = $stagedPkg
$env:ROUTED_ENGINE = if ($env:ROUTED_ENGINE) { $env:ROUTED_ENGINE } else { "heuristic" }
$env:ROUTED_BEST = "1"
$env:ROUTED_FORCE_VIRTUAL = "1"
$env:ROUTED_HARNESS_MODELS = (Join-Path $stagedPkg "config\models.json")
$prevPy = if ($env:PYTHONPATH) { $env:PYTHONPATH } else { "" }
$env:PYTHONPATH = "$AgentDir;$prevPy"

# Harbor Pi forwards host provider keys into the trial when present.
# Ensure all three free-tier keys are exported for this process tree.

Write-Host "== Harbor live Best (copperline/auto → google cheap pin as -m bootstrap) =="
$harborArgs = @(
  "--from", "harbor@0.28.0", "harbor", "run",
  "-p", $TaskPath,
  "-a", "routed_pi:RoutedPi",
  # Bootstrap physical; extension registers copperline/auto and route() dispatches live tiers.
  "-m", "google/gemini-2.5-flash-lite",
  "-o", $JobsDir,
  "-n", "1",
  "-k", "1",
  "--agent-setup-timeout-multiplier", "3",
  "--environment-build-timeout-multiplier", "3",
  "--ak", "version=1.8.0",
  "--ak", "skip_install=true",
  "--ak", "max_turns=3",
  "--artifact", "/logs/agent",
  "-y"
)

$logFile = Join-Path $OutDir "harbor-run.log"
$errFile = Join-Path $OutDir "harbor-run.err.log"
# uvx writes progress to stderr; Start-Process avoids NativeCommandError aborting the run.
# Quote args with spaces (this repo path contains spaces).
$argLine = ($harborArgs | ForEach-Object {
  $a = "$_"
  if ($a -match '[\s"]') { '"' + ($a -replace '"', '\"') + '"' } else { $a }
}) -join " "
$p = Start-Process -FilePath "uvx" -ArgumentList $argLine -WorkingDirectory $Root `
  -Wait -PassThru -NoNewWindow `
  -RedirectStandardOutput $logFile -RedirectStandardError $errFile
$runExit = $p.ExitCode
if (Test-Path $errFile) { Get-Content $errFile | Add-Content $logFile }

$hits = @()
Get-ChildItem -Path $JobsDir -Recurse -Include "*.jsonl","pi.txt","receipt.json","decisions.jsonl" -ErrorAction SilentlyContinue | ForEach-Object {
  if (Select-String -Path $_.FullName -Pattern "routed-harness.boot|routed-harness.decision|routed-harness.receipt|copperline/auto|google/|anthropic/" -Quiet -ErrorAction SilentlyContinue) {
    $hits += $_.FullName
  }
}

$summary = [ordered]@{
  ts = (Get-Date).ToUniversalTime().ToString("o")
  task = (Get-Content $TaskIdFile -ErrorAction SilentlyContinue | Select-Object -First 1)
  stagedPackage = $stagedPkg
  engine = $env:ROUTED_ENGINE
  harborExit = $runExit
  evidenceFiles = $hits
  liveOk = ($hits.Count -gt 0)
  note = "Free-tier live smoke: real keys via use-env.ps1; full src/ + typebox staged; max_turns=3."
}
$summary | ConvertTo-Json -Depth 5 | Set-Content (Join-Path $OutDir "live-summary.json") -Encoding utf8
Write-Host ($summary | ConvertTo-Json -Depth 5)

if (-not $summary.liveOk) {
  Write-Host "LIVE SMOKE FAILED: no routed-harness / live provider evidence"
  exit 1
}
Write-Host "LIVE SMOKE OK"
exit 0
