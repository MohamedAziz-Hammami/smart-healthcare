$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Write-Host "Starting SmartHealthCare Bidirectional MongoDB Sync (Local <-> Atlas)..." -ForegroundColor Cyan
python "$root\scripts\sync_local_atlas.py" --interval 2
