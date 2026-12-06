param(
  [Parameter(Mandatory=$true)][string]$HtmlPath,
  [Parameter(Mandatory=$true)][string]$OutPngPath,
  [int]$Width = 1080,
  [int]$Height = 1350,
  [string]$BrowserPath = ""
)

$ErrorActionPreference = "Stop"

function Resolve-Browser {
  param([string]$ExplicitPath)
  if ($ExplicitPath -and (Test-Path $ExplicitPath)) { return $ExplicitPath }
  if ($env:LINKEDIN_RENDER_BROWSER -and (Test-Path $env:LINKEDIN_RENDER_BROWSER)) {
    return $env:LINKEDIN_RENDER_BROWSER
  }

  $candidates = @(
    (Join-Path $env:ProgramFiles "Google\Chrome\Application\chrome.exe"),
    (Join-Path ${env:ProgramFiles(x86)} "Google\Chrome\Application\chrome.exe"),
    (Join-Path $env:LOCALAPPDATA "Google\Chrome\Application\chrome.exe"),
    (Join-Path $env:ProgramFiles "Microsoft\Edge\Application\msedge.exe"),
    (Join-Path ${env:ProgramFiles(x86)} "Microsoft\Edge\Application\msedge.exe"),
    (Join-Path $env:LOCALAPPDATA "Microsoft\Edge\Application\msedge.exe")
  ) | Where-Object { $_ -and (Test-Path $_) }

  if ($candidates.Count -gt 0) { return $candidates[0] }

  foreach ($cmd in @("chrome", "msedge", "chromium", "chromium-browser")) {
    $found = Get-Command $cmd -ErrorAction SilentlyContinue
    if ($found) { return $found.Source }
  }

  throw "Neither Chrome, Edge, nor Chromium was found. Pass -BrowserPath or set LINKEDIN_RENDER_BROWSER."
}

$browser = Resolve-Browser -ExplicitPath $BrowserPath
$resolvedHtml = (Resolve-Path $HtmlPath).Path
$uri = [System.Uri]::new($resolvedHtml).AbsoluteUri
$outDir = Split-Path -Parent $OutPngPath
if ($outDir -and !(Test-Path $outDir)) {
  New-Item -ItemType Directory -Force -Path $outDir | Out-Null
}

$tmpProfile = Join-Path ([System.IO.Path]::GetTempPath()) ("li_render_" + [System.Guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Force -Path $tmpProfile | Out-Null

try {
  $argsList = @(
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--hide-scrollbars",
    "--force-device-scale-factor=2",
    "--user-data-dir=`"$tmpProfile`"",
    "--window-size=$Width,$Height",
    "--screenshot=`"$OutPngPath`"",
    "`"$uri`""
  )
  $proc = Start-Process -FilePath $browser -ArgumentList $argsList -Wait -PassThru -NoNewWindow
  if (!(Test-Path $OutPngPath)) {
    throw "Screenshot was not created at $OutPngPath (exit code $($proc.ExitCode))"
  }
  Write-Output "Rendered PNG: $OutPngPath"
} finally {
  Remove-Item -Path $tmpProfile -Recurse -Force -ErrorAction SilentlyContinue
}
