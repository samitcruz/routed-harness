# Low-cost hosted-substitute Best trial (ROUTED_ENGINE=hosted). Free-tier: max_turns≤2.
# Usage:
#   . .\scripts\use-env.ps1
#   .\experiments\phase2\scripts\harbor-hosted-trial.ps1
$ErrorActionPreference = "Continue"
$Root = Resolve-Path (Join-Path $PSScriptRoot "..\..\..")
$env:ROUTED_ENGINE = "hosted"
$OutDir = Join-Path $Root "experiments\phase2\output\harbor-hosted-trial"
$JobsDir = Join-Path $OutDir "jobs"
$TaskPath = Join-Path $Root "harbor\smoke\tasks\harbor-marker-smoke"
$AgentDir = Join-Path $Root "experiments\phase2\harbor_agent"
$StageDir = Join-Path $Root "experiments\phase2\output\staged-routed-harness"
$UseEnv = Join-Path $Root "scripts\use-env.ps1"

New-Item -ItemType Directory -Force -Path $OutDir, $JobsDir | Out-Null
if (Test-Path $UseEnv) { . $UseEnv }
Remove-Item Env:OPENAI_BASE_URL -ErrorAction SilentlyContinue

$stagedPkg = & (Join-Path $PSScriptRoot "stage-routed-harness.ps1") -OutDir $StageDir | Select-Object -Last 1
$stagedPkg = "$stagedPkg".Trim()
$env:ROUTED_HARBOR_EXTENSIONS = $stagedPkg
$env:ROUTED_HARNESS_MODELS = (Join-Path $stagedPkg "config\models.json")
$env:ROUTED_BEST = "1"
$env:ROUTED_FORCE_VIRTUAL = "1"
$prevPy = if ($env:PYTHONPATH) { $env:PYTHONPATH } else { "" }
$env:PYTHONPATH = "$AgentDir;$prevPy"

$harborArgs = @(
  "--from", "harbor@0.28.0", "harbor", "run",
  "-p", $TaskPath,
  "-a", "routed_pi:RoutedPi",
  "-m", "google/gemini-2.5-flash-lite",
  "-o", $JobsDir,
  "-n", "1", "-k", "1",
  "--agent-setup-timeout-multiplier", "3",
  "--environment-build-timeout-multiplier", "3",
  "--ak", "version=1.8.0",
  "--ak", "skip_install=true",
  "--ak", "max_turns=2",
  "--artifact", "/logs/agent",
  "-y"
)

$logFile = Join-Path $OutDir "harbor-run.log"
$errFile = Join-Path $OutDir "harbor-run.err.log"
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
Get-ChildItem -Path $JobsDir -Recurse -Include "*.jsonl","pi.txt" -ErrorAction SilentlyContinue | ForEach-Object {
  if (Select-String -Path $_.FullName -Pattern "routed-harness|hosted|copperline/auto" -Quiet -ErrorAction SilentlyContinue) {
    $hits += $_.FullName
  }
}

$lock = [ordered]@{
  ts = (Get-Date).ToUniversalTime().ToString("o")
  engineTried = "hosted"
  harborExit = $runExit
  evidenceFiles = $hits
  # Default per plan: keep heuristic for held-out unless this trial is clearly better.
  bestLocked = "heuristic"
  rationale = "Hosted substitute trial recorded; default lock remains heuristic for held-out (tiny n / free-tier)."
}
$lock | ConvertTo-Json -Depth 5 | Set-Content (Join-Path $OutDir "engine-lock.json") -Encoding utf8
$lock | ConvertTo-Json -Depth 5 | Set-Content (Join-Path $Root "config\engine-lock.json") -Encoding utf8
Write-Host ($lock | ConvertTo-Json -Depth 5)
exit 0
