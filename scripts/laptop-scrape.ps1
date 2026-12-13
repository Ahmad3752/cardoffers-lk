# Scrapes the banks whose firewalls block GitHub's servers (CloudFront 403 since 13 Dec 2026)
# from this PC's home connection, straight into Turso. The daily GitHub run skips these banks.
# Run by hand, or daily via the task that install-laptop-task.ps1 creates.
# Output goes to scrapers\.raw\laptop-scrape.log (git-ignored).
$Banks = "boc,ntb,commercial-bank"

$Repo = Split-Path $PSScriptRoot -Parent
Set-Location $Repo
$LogDir = Join-Path $Repo "scrapers\.raw"
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
$Log = Join-Path $LogDir "laptop-scrape.log"
function Note([string]$msg) { Add-Content -Path $Log -Value "$(Get-Date -Format s) $msg" }

Note "---- start ($Banks)"

# Turso credentials from .ENV (git-ignored). Without them the scrape would write to db/local.db.
$EnvFile = Join-Path $Repo ".ENV"
if (-not (Test-Path $EnvFile)) { Note "STOP: no .ENV file in $Repo"; exit 1 }
foreach ($line in Get-Content $EnvFile) {
  $k, $v = $line -split "=", 2
  if ($k -and $v) { Set-Item "env:$($k.Trim())" $v.Trim() }
}
if (-not ($env:DATABASE_URL -like "libsql://*") -or -not $env:DATABASE_AUTH_TOKEN) {
  Note "STOP: .ENV must set DATABASE_URL (libsql://...) and DATABASE_AUTH_TOKEN"
  exit 1
}

# Pick up scraper fixes pushed from elsewhere, if git is available. A failed pull (local edits)
# just means: scrape with the code that is here.
if (Get-Command git -ErrorAction SilentlyContinue) {
  $before = (git rev-parse HEAD)
  cmd.exe /c "git pull --ff-only >> `"$Log`" 2>&1"
  if ($LASTEXITCODE -ne 0) { Note "git pull failed; scraping with the current local code" }
  elseif ((git diff --name-only $before HEAD) -contains "package-lock.json") {
    cmd.exe /c "npm ci --no-audit --no-fund >> `"$Log`" 2>&1"
  }
} else {
  Note "git not on PATH; skipping update"
}

# cmd.exe does the redirection so npm's warnings on stderr can't stop PowerShell.
cmd.exe /c "npm run scrape -- --only $Banks >> `"$Log`" 2>&1"
if ($LASTEXITCODE -ne 0) { Note "some banks failed (see the summary above); their last good offers stay on the site" }
Note "---- end (exit $LASTEXITCODE)"
exit $LASTEXITCODE
