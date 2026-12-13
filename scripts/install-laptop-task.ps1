# One-time setup: runs laptop-scrape.ps1 every day at 09:17. If the PC is off or asleep then,
# Windows runs it as soon as it is back on and online. Run in PowerShell from the repo folder:
#   powershell -ExecutionPolicy Bypass -File scripts\install-laptop-task.ps1
# Remove later with: Unregister-ScheduledTask -TaskName "cardoffers-lk laptop scrape"
$Script = Join-Path $PSScriptRoot "laptop-scrape.ps1"
$Action = New-ScheduledTaskAction -Execute "powershell.exe" `
  -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$Script`""
$Trigger = New-ScheduledTaskTrigger -Daily -At "09:17"
$Settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -RunOnlyIfNetworkAvailable `
  -ExecutionTimeLimit (New-TimeSpan -Hours 1)
Register-ScheduledTask -TaskName "cardoffers-lk laptop scrape" -Action $Action -Trigger $Trigger `
  -Settings $Settings -Description "Scrapes BOC, Nations Trust and Commercial Bank into Turso (they block GitHub)" -Force | Out-Null
Write-Host "Scheduled: 'cardoffers-lk laptop scrape' daily at 09:17 (or when the PC is next on)."
Write-Host "Run it now with: Start-ScheduledTask -TaskName 'cardoffers-lk laptop scrape'"
