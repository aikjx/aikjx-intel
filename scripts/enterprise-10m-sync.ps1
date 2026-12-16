<#
.SYNOPSIS
  AI科级星 (AIKJX.com) 本地/VPS 企业级 10 分钟定时采集、校验、Git 归档与自动推送脚本
.EXAMPLE
  # 单次执行（同步 + 校验 + 有新增才提交并推送）
  .\scripts\enterprise-10m-sync.ps1 -Once

  # 每 10 分钟循环常驻运行
  .\scripts\enterprise-10m-sync.ps1
#>
param(
  [int]$IntervalMinutes = 10,
  [switch]$Once,
  [string]$Proxy = "http://127.0.0.1:7897"
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot

if ($Proxy -and -not $env:AIKJX_HTTP_PROXY) {
  $env:AIKJX_HTTP_PROXY = $Proxy
}

function Invoke-SyncCycle {
  $ts = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
  Write-Host "[$ts] 启动 AI科级星 企业级采集周期..."
  $pyExe = if (Test-Path ".venv\Scripts\python.exe") { ".\.venv\Scripts\python.exe" } else { "python" }
  & $pyExe -m unittest discover -s tests -p "test_*.py"
  & $pyExe updater/daily_sync.py
  & $pyExe updater/social_pulse.py
  & $pyExe updater/compliance_gate.py
  pnpm run test

  git add src/data/radar.json src/data/history-2026-12.json src/data/sync-status.json src/data/audit-log.json src/data/audit-log.ndjson src/data/social-pulse.json src/data/compliance-report.json public/rss.xml
  $staged = git diff --cached --name-only
  if ($staged) {
    $msg = "chore(radar): 10m enterprise sync ($(Get-Date -Format 'yyyy-MM-dd HH:mm'))"
    git commit -m $msg
    if ($Proxy) {
      git -c "http.proxy=$Proxy" push origin main
    } else {
      git push origin main
    }
    Write-Host "[$ts] 已归档并推送至 GitHub。"
  } else {
    Write-Host "[$ts] 无数据变更，跳过 Git 提交。"
  }
}

if ($Once) {
  Invoke-SyncCycle
  exit 0
}

while ($true) {
  try {
    Invoke-SyncCycle
  } catch {
    Write-Warning "本轮同步异常（将在下个 10 分钟周期重试）: $_"
  }
  Start-Sleep -Seconds ($IntervalMinutes * 60)
}
