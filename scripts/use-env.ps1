# Load gitignored `.env` into the current PowerShell session for Pi / Harbor.
# Usage (from repo root):
#   . .\scripts\use-env.ps1
# Then run pi / harbor commands in the same shell.

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $root ".env"

if (-not (Test-Path $envFile)) {
	Write-Error "Missing .env — copy .env.example to .env and paste your keys."
}

$loaded = 0
Get-Content $envFile | ForEach-Object {
	$line = $_.Trim()
	if (-not $line -or $line.StartsWith("#")) { return }
	$eq = $line.IndexOf("=")
	if ($eq -lt 1) { return }
	$name = $line.Substring(0, $eq).Trim()
	$value = $line.Substring($eq + 1).Trim()
	if ($value.StartsWith('"') -and $value.EndsWith('"')) {
		$value = $value.Substring(1, $value.Length - 2)
	}
	Set-Item -Path "Env:$name" -Value $value
	$loaded++
}

Write-Host "Loaded $loaded vars from .env"
foreach ($k in @("GEMINI_API_KEY", "OPENAI_API_KEY", "ANTHROPIC_API_KEY")) {
	$v = [Environment]::GetEnvironmentVariable($k)
	if (-not $v -or $v -like "REPLACE_*") {
		Write-Host "  $k : not set (still placeholder or empty)"
	} else {
		Write-Host "  $k : set ($($v.Length) chars)"
	}
}
