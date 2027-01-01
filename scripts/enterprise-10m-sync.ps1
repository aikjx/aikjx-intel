<#
.SYNOPSIS
  AI科级星 (AIKJX.com) 本地只读预览脚本（已降级：不写数据、不提交、不推送、不部署）
.DESCRIPTION
  治理调整（2027-01-01）：GitHub Actions（.github/workflows/daily-update.yml）是 AIKJX 数据的唯一写入者。
  本脚本只做只读巡检：显示工作树状态与最近一次同步记录，避免并发写同一批生成物造成合并冲突。
  采集与发布请通过 GitHub Actions 定时任务或手动 workflow_dispatch 触发。
.EXAMPLE
  # 单次只读巡检
  .\scripts\enterprise-10m-sync.ps1 -Once

  # 每 10 分钟只读巡检（不写入任何数据）
  .\scripts\enterprise-10m-sync.ps1 -IntervalMinutes 10

  # 输出 JSON 便于脚本消费
  .\scripts\enterprise-10m-sync.ps1 -Once -Json
#>
param(
  [int]$IntervalMinutes = 10,
  [switch]$Once,
  [switch]$Json,
  [string]$Proxy = ""
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot

function Invoke-PreviewCycle {
  $ts = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
  $statusPath = Join-Path $RepoRoot "src/data/sync-status.json"
  $status = $null
  if (Test-Path -LiteralPath $statusPath) {
    try {
      $status = Get-Content -LiteralPath $statusPath -Raw -Encoding UTF8 | ConvertFrom-Json
    } catch {
      $status = $null
    }
  }
  $changes = @(git status --short 2>$null)
  $report = [ordered]@{
    checkedAt = $ts
    mode = "read-only-preview"
    singleWriter = "GitHub Actions (.github/workflows/daily-update.yml)"
    lastRunAt = if ($status) { $status.lastRunAt } else { $null }
    lastRunId = if ($status) { $status.runId } else { $null }
    dirtyFiles = $changes.Count
    dirtyList = $changes
  }
  if ($Json) {
    $report | ConvertTo-Json -Depth 4
    return
  }
  Write-Host "[$ts] AIKJX 只读巡检（本脚本不写入数据、不提交、不推送、不部署）"
  Write-Host "  唯一写入者: GitHub Actions (.github/workflows/daily-update.yml)"
  if ($status) {
    Write-Host "  最近同步: runId=$($status.runId) lastRunAt=$($status.lastRunAt)"
  } else {
    Write-Host "  最近同步: 未找到 src/data/sync-status.json"
  }
  if ($changes.Count -gt 0) {
    Write-Host "  本地未提交改动($($changes.Count)):"
    $changes | ForEach-Object { Write-Host "    $_" }
  } else {
    Write-Host "  本地工作树干净"
  }
}

if ($Once) {
  Invoke-PreviewCycle
  exit 0
}

while ($true) {
  try {
    Invoke-PreviewCycle
  } catch {
    Write-Warning "只读巡检异常（将在下个周期重试）: $_"
  }
  Start-Sleep -Seconds ($IntervalMinutes * 60)
}
