# What If animation - one-time Windows setup
$ErrorActionPreference = "Continue"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

function Has($cmd) { [bool](Get-Command $cmd -ErrorAction SilentlyContinue) }
function RefreshPath {
  $env:Path = [Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [Environment]::GetEnvironmentVariable("Path","User")
}

Write-Host "`n== 1/5 Installing tools (skips what you already have) ==" -ForegroundColor Cyan
if (-not (Has node))    { winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements }
if (-not (Has ffmpeg))  { winget install -e --id Gyan.FFmpeg --accept-source-agreements --accept-package-agreements }
if (-not (Has python))  { winget install -e --id Python.Python.3.12 --accept-source-agreements --accept-package-agreements }
if (-not (Has git))     { winget install -e --id Git.Git --accept-source-agreements --accept-package-agreements }
RefreshPath

Write-Host "`n== 2/5 Python packages (numpy, Pillow, Whisper for word timings) ==" -ForegroundColor Cyan
python -m pip install --upgrade numpy Pillow openai-whisper

Write-Host "`n== 3/5 Studio packages (npm install, a few minutes) ==" -ForegroundColor Cyan
Set-Location "$root\what-if-studio"
npm install
Set-Location $root

Write-Host "`n== 4/5 Claude Code ==" -ForegroundColor Cyan
if (Has claude) { Write-Host "Claude Code is already installed." }
else {
  Write-Host "Installing Claude Code..."
  Invoke-RestMethod https://claude.ai/install.ps1 | Invoke-Expression
  RefreshPath
}

Write-Host "`n== 5/5 Google Gemini key ==" -ForegroundColor Cyan
$k = [Environment]::GetEnvironmentVariable("GEMINI_API_KEY", "User")
if (-not $k) { $k = [Environment]::GetEnvironmentVariable("GEMINI_API_KEY", "Machine") }
if ($k) { Write-Host "GEMINI_API_KEY is already set - the voice will use it." }
else {
  $key = Read-Host "No GEMINI_API_KEY found. Paste your key from aistudio.google.com (or press Enter to skip)"
  if ($key) { [Environment]::SetEnvironmentVariable("GEMINI_API_KEY", $key, "User"); Write-Host "Saved." }
  else { Write-Host 'Skipped. Set it later with:  setx GEMINI_API_KEY "your-key"' }
}

Write-Host "`nDone! To start: double-click START.bat" -ForegroundColor Green
Read-Host "Press Enter to close"
