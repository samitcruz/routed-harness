# Build RESULTS table rows from runs/heldout-manifest.jsonl (latest per config×task).
$ErrorActionPreference = "Continue"
$Root = Resolve-Path (Join-Path $PSScriptRoot "..")
$manifest = Join-Path $Root "runs\heldout-manifest.jsonl"
if (-not (Test-Path $manifest)) { Write-Error "missing $manifest"; exit 1 }

$rows = Get-Content $manifest | ForEach-Object { $_ | ConvertFrom-Json }
$latest = $rows | Group-Object { "$($_.config)|$($_.taskId)" } | ForEach-Object {
  $_.Group | Sort-Object ts | Select-Object -Last 1
}

function Get-RewardHint([string]$outDir) {
  $rj = Get-ChildItem -Path (Join-Path $outDir "jobs") -Recurse -Filter result.json -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if (-not $rj) { return "n/a" }
  try {
    $j = Get-Content $rj.FullName -Raw | ConvertFrom-Json
    if ($j.stats.n_errored_trials -gt 0) { return "error" }
    if ($j.stats.n_completed_trials -gt 0 -and $j.finished_at) { return "ran" }
    return "incomplete"
  } catch { return "n/a" }
}

function Get-BestEvidence([string]$outDir) {
  $files = Get-ChildItem -Path (Join-Path $outDir "jobs") -Recurse -Include "*.jsonl","pi.txt" -ErrorAction SilentlyContinue
  $n = 0
  foreach ($f in $files) {
    if (Select-String -Path $f.FullName -Pattern "routed-harness\.(boot|decision|receipt)" -Quiet) { $n++ }
  }
  return $n
}

$out = @()
foreach ($r in ($latest | Sort-Object taskId, config)) {
  $hint = Get-RewardHint $r.outDir
  $ev = if ($r.config -eq "Best") { Get-BestEvidence $r.outDir } else { "" }
  $out += [pscustomobject]@{
    config = $r.config
    taskId = $r.taskId
    harborExit = $r.harborExit
    status = $r.status
    runHint = $hint
    bestEvidenceFiles = $ev
    outDir = $r.outDir
    ts = $r.ts
  }
}

$summaryPath = Join-Path $Root "runs\heldout-latest-summary.json"
$out | ConvertTo-Json -Depth 5 | Set-Content $summaryPath -Encoding utf8
$out | Format-Table config,taskId,harborExit,status,runHint,bestEvidenceFiles -AutoSize
Write-Host "Wrote $summaryPath"
