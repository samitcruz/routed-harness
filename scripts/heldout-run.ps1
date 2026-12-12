# Serialize HELDOUT A / B / Best under free-tier caps (max_turns low, one job at a time).
# Usage:
#   . .\scripts\use-env.ps1
#   .\scripts\heldout-run.ps1 [-Config A|B|Best|All] [-TaskIndex 1..5] [-MaxTurns 6]
param(
  [ValidateSet("A", "B", "Best", "All")]
  [string]$Config = "All",
  [int]$TaskIndex = 0,
  [int]$MaxTurns = 6
)

$ErrorActionPreference = "Continue"
$Root = Resolve-Path (Join-Path $PSScriptRoot "..")
. (Join-Path $Root "scripts\use-env.ps1")
Remove-Item Env:OPENAI_BASE_URL -ErrorAction SilentlyContinue

$HeldOut = @(
  "nesquena__hermes-webui-330_interface",
  "pyinfra-dev__pyinfra-1679_interface",
  "copier-org__copier-2646",
  "olofk__fusesoc-776_interface",
  "sigma67__ytmusicapi-909_interface"
)

$RunsRoot = Join-Path $Root "runs"
$TracesRoot = Join-Path $Root "traces"
$AgentDir = Join-Path $Root "experiments\phase2\harbor_agent"
$StageDir = Join-Path $Root "experiments\phase2\output\staged-routed-harness"
$TasksDir = Join-Path $Root "harbor\heldout\tasks"
$Manifest = Join-Path $RunsRoot "heldout-manifest.jsonl"

New-Item -ItemType Directory -Force -Path $RunsRoot, $TracesRoot, $TasksDir | Out-Null

$engineLockPath = Join-Path $Root "config\engine-lock.json"
$bestEngine = "heuristic"
if (Test-Path $engineLockPath) {
  try {
    $bestEngine = (Get-Content $engineLockPath -Raw | ConvertFrom-Json).bestLocked
  } catch {}
}

function Ensure-TaskPath([string]$id) {
  $local = Join-Path $TasksDir $id
  if (Test-Path (Join-Path $local "task.toml")) { return $local }
  # Harbor Hub package name: swe-rebench/<task_id>
  $downloadLog = Join-Path $RunsRoot "download-$id.log"
  $downloadErr = Join-Path $RunsRoot "download-$id.err.log"
  $pkg = "swe-rebench/$id"
  $argLine = "--from harbor@0.28.0 harbor tasks download `"$pkg`" -o `"$TasksDir`""
  $p = Start-Process -FilePath "uvx" -ArgumentList $argLine -WorkingDirectory $Root `
    -Wait -PassThru -NoNewWindow `
    -RedirectStandardOutput $downloadLog -RedirectStandardError $downloadErr
  if (Test-Path $downloadErr) { Get-Content $downloadErr | Add-Content $downloadLog }
  "downloadExit=$($p.ExitCode)" | Add-Content $downloadLog
  if (Test-Path (Join-Path $local "task.toml")) { return $local }
  $alt = Get-ChildItem -Path $TasksDir -Recurse -Filter "task.toml" -ErrorAction SilentlyContinue |
    Where-Object { $_.Directory.Name -eq $id -or $_.Directory.Name -like "*$id*" } |
    Select-Object -First 1
  if ($alt) { return $alt.Directory.FullName }
  return $null
}

function Run-One([string]$cfg, [string]$id, [int]$idx) {
  $out = Join-Path $RunsRoot ("{0:D2}-{1}-{2}" -f $idx, $cfg.ToLower(), $id)
  $jobs = Join-Path $out "jobs"
  New-Item -ItemType Directory -Force -Path $jobs | Out-Null

  $taskPath = Ensure-TaskPath $id
  $row = [ordered]@{
    ts = (Get-Date).ToUniversalTime().ToString("o")
    config = $cfg
    taskId = $id
    outDir = $out
    status = "pending"
  }

  if (-not $taskPath) {
    $row.status = "blocked_download"
    $row.note = "SWE-rebench task not available locally; Hub download failed or needs auth. See runs/download-*.log"
    ($row | ConvertTo-Json -Compress) | Add-Content $Manifest
    $row | ConvertTo-Json | Set-Content (Join-Path $out "summary.json") -Encoding utf8
    Write-Host "BLOCKED $cfg $id — task download"
    return
  }

  $model = switch ($cfg) {
    "A" { "anthropic/claude-haiku-4-5" }
    "B" { "google/gemini-2.5-flash-lite" }
    "Best" { "google/gemini-2.5-flash-lite" } # bootstrap; extension registers copperline/auto
  }

  $agent = "pi"
  $prevPy = if ($env:PYTHONPATH) { $env:PYTHONPATH } else { "" }
  if ($cfg -eq "Best") {
    $stagedPkg = & (Join-Path $Root "experiments\phase2\scripts\stage-routed-harness.ps1") -OutDir $StageDir |
      Select-Object -Last 1
    $stagedPkg = "$stagedPkg".Trim()
    $env:ROUTED_HARBOR_EXTENSIONS = $stagedPkg
    $env:ROUTED_ENGINE = $bestEngine
    $env:ROUTED_BEST = "1"
    $env:ROUTED_FORCE_VIRTUAL = "1"
    $env:ROUTED_HARNESS_MODELS = (Join-Path $stagedPkg "config\models.json")
    $env:PYTHONPATH = "$AgentDir;$prevPy"
    $agent = "routed_pi:RoutedPi"
  } else {
    Remove-Item Env:ROUTED_HARBOR_EXTENSIONS -ErrorAction SilentlyContinue
    $env:PYTHONPATH = $prevPy
  }

  $harborArgs = @(
    "--from", "harbor@0.28.0", "harbor", "run",
    "-p", $taskPath,
    "-a", $agent,
    "-m", $model,
    "-o", $jobs,
    "-n", "1", "-k", "1",
    "--agent-setup-timeout-multiplier", "5",
    "--environment-build-timeout-multiplier", "5",
    "--ak", "version=1.8.0",
    # Held-out Dockerfiles bake Node+Pi; skip agent-setup nvm clone (TLS flaky).
    "--ak", "skip_install=true",
    "--ak", "max_turns=$MaxTurns",
    "--artifact", "/logs/agent",
    "-y"
  )

  Write-Host "== $cfg / $id =="
  $logFile = Join-Path $out "harbor-run.log"
  $errFile = Join-Path $out "harbor-run.err.log"
  $argLine = ($harborArgs | ForEach-Object {
    $a = "$_"
    if ($a -match '[\s"]') { '"' + ($a -replace '"', '\"') + '"' } else { $a }
  }) -join " "
  $p = Start-Process -FilePath "uvx" -ArgumentList $argLine -WorkingDirectory $Root `
    -Wait -PassThru -NoNewWindow `
    -RedirectStandardOutput $logFile -RedirectStandardError $errFile
  $row.harborExit = $p.ExitCode
  if (Test-Path $errFile) { Get-Content $errFile | Add-Content $logFile }
  $row.status = if ($p.ExitCode -eq 0) { "completed" } else { "failed_or_nonzero" }

  if ($cfg -eq "Best") {
    $traceDest = Join-Path $TracesRoot ("{0:D2}-{1}" -f $idx, $id)
    New-Item -ItemType Directory -Force -Path $traceDest | Out-Null
    Get-ChildItem -Path $jobs -Recurse -Include "decisions.jsonl","receipt.json","*.jsonl","pi.txt" -ErrorAction SilentlyContinue |
      ForEach-Object {
        Copy-Item $_.FullName (Join-Path $traceDest $_.Name) -Force -ErrorAction SilentlyContinue
      }
    $row.traces = $traceDest
  }

  ($row | ConvertTo-Json -Compress) | Add-Content $Manifest
  $row | ConvertTo-Json -Depth 5 | Set-Content (Join-Path $out "summary.json") -Encoding utf8
}

$configs = if ($Config -eq "All") { @("A", "B", "Best") } else { @($Config) }
$indices = if ($TaskIndex -ge 1 -and $TaskIndex -le 5) { @($TaskIndex) } else { 1..5 }

foreach ($i in $indices) {
  $id = $HeldOut[$i - 1]
  foreach ($cfg in $configs) {
    Run-One $cfg $id $i
  }
}

Write-Host "Held-out batch finished. Manifest: $Manifest"
