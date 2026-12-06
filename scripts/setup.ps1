param(
  [switch]$Antigravity,
  [switch]$Claude,
  [switch]$All
)

$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path

if (-not ($Antigravity -or $Claude -or $All)) {
  $All = $true
}

Write-Host "Repo root: $RepoRoot" -ForegroundColor Cyan

# 1. Scaffold local memory folder for standalone / Claude Code usage
$MemoryDir = Join-Path $RepoRoot "linkedin-memory"
if (!(Test-Path $MemoryDir)) {
  New-Item -ItemType Directory -Force -Path $MemoryDir | Out-Null
}
$ExampleDir = Join-Path $RepoRoot "memory.example"
if (Test-Path (Join-Path $ExampleDir "post-log.md")) {
  $TargetPostLog = Join-Path $MemoryDir "post-log.md"
  if (!(Test-Path $TargetPostLog)) {
    Copy-Item (Join-Path $ExampleDir "post-log.md") $TargetPostLog
    Write-Host "Created starter $TargetPostLog" -ForegroundColor Green
  }
}

# Copy .env.example -> .env if missing
$EnvFile = Join-Path $RepoRoot ".env"
if (!(Test-Path $EnvFile) -and (Test-Path (Join-Path $RepoRoot ".env.example"))) {
  Copy-Item (Join-Path $RepoRoot ".env.example") $EnvFile
  Write-Host "Created starter .env at $EnvFile (fill only the optional tokens you use)" -ForegroundColor Green
}

# 2. Claude Code: create directory junctions in .claude\skills\* (works without Admin on Windows)
if ($Claude -or $All) {
  $ClaudeSkillsDir = Join-Path $RepoRoot ".claude\skills"
  New-Item -ItemType Directory -Force -Path $ClaudeSkillsDir | Out-Null
  Get-ChildItem (Join-Path $RepoRoot "skills") -Directory | ForEach-Object {
    $linkPath = Join-Path $ClaudeSkillsDir $_.Name
    if (!(Test-Path $linkPath)) {
      cmd /c mklink /J "`"$linkPath`"" "`"$($_.FullName)`"" | Out-Null
    }
  }
  Write-Host "Claude Code skill junctions ready in $ClaudeSkillsDir" -ForegroundColor Green
}

# 3. Antigravity: install/link into ~/.gemini/config/plugins/linkedin-skills & plugin_data
if ($Antigravity -or $All) {
  $AgPluginRoot = Join-Path $env:USERPROFILE ".gemini\config\plugins\linkedin-skills"
  $AgDataRoot = Join-Path $env:USERPROFILE ".gemini\config\plugin_data\linkedin-skills"
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent $AgPluginRoot) | Out-Null
  New-Item -ItemType Directory -Force -Path $AgDataRoot | Out-Null

  if (Test-Path $AgPluginRoot) {
    Write-Host "Antigravity plugin path already exists at $AgPluginRoot (left untouched)." -ForegroundColor Yellow
  } else {
    cmd /c mklink /J "`"$AgPluginRoot`"" "`"$RepoRoot`"" | Out-Null
    Write-Host "Linked Antigravity plugin junction: $AgPluginRoot -> $RepoRoot" -ForegroundColor Green
  }

  $AgPostLog = Join-Path $AgDataRoot "post-log.md"
  if (!(Test-Path $AgPostLog) -and (Test-Path (Join-Path $ExampleDir "post-log.md"))) {
    Copy-Item (Join-Path $ExampleDir "post-log.md") $AgPostLog
    Write-Host "Created starter Antigravity post-log at $AgPostLog" -ForegroundColor Green
  }
}

Write-Host "`nSetup complete! Next:" -ForegroundColor Cyan
Write-Host "  1. (Optional) Edit .env (or ~/.gemini/config/plugin_data/linkedin-skills/.env) for Publora / Apify / Pixfaro / Telegram."
Write-Host "  2. (Optional) Telegram setup: node scripts/telegram_approval.mjs init --token <BOT_TOKEN>"
Write-Host "  3. Ask Claude Code or Antigravity to write a LinkedIn post or analyze your reach."
