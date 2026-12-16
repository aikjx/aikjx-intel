# AI科级星 (AIKJX.com) · 所有人的 AI · 科技 · 物理 · 数学情报网

> **定位**：融合 **AI、科技、物理、数学** 的前沿动态与常青原理，汇总 **核心 AI 工具与网站**，以 **每 10 分钟企业级自动采集 + Git 历史归档 + 哈希链审计** 长期稳定运营。  
> **技术栈**：React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + Lucide Icons + Python 企业级采集引擎 + GitHub Actions。

## 核心板块

1. **12 月融合情报雷达 (`RadarView`)**：2026 年 12 月最新 AI（GPT-6.3 Astra、Qwen4、DeepSeek-V4.1-Flash、MiniMax M4、MicroVM Durable Execution）、数学（Lean 4 形式化证明浪潮）、物理（磷化铌纳米互连、反向音爆、时空涨落）与工程破坏性变更。
2. **所有人的 AI 工具与网站大全 (`ToolsView`)**：收录 ChatGPT、Claude / Claude Code、Gemini、DeepSeek、通义千问、Kimi、Perplexity、Hugging Face、Antigravity / Cursor / Windsurf、Dify & n8n、arXiv / Lean 4、Wolfram Alpha / Semantic Scholar、vLLM / Ollama、ComfyUI、Lenovo Legion Toolkit、UXTU、WinDirStat、System Informer、uv。
3. **数理 × AI 常青知识图谱 (`LearnGraphView`)**：交互式 SVG 图谱串联线性代数、香农熵、热力学扩散、Scaling Laws 与分布式哈希链审计。
4. **Git 历史归档与企业级审计台 (`HistoryAuditView`)**：按月/分类回溯历史记录，公开展示每个信源的健康状态、响应耗时与 SHA-256 前向哈希链审计账本。
5. **监控与商业化订阅 (`WatchView`)** + **实测交流区 (`TalkView`)**。

## 企业级 10 分钟自动更新与 Git 归档

- 采集引擎：[updater/daily_sync.py](updater/daily_sync.py)
  - 锁文件防并发（`updater/.sync.lock`）
  - SHA-256 内容指纹幂等去重（杜绝重复数据与无效提交）
  - 单信源故障隔离 + 连续失败 3 次自动熔断器
  - 原子文件替换（`.tmp -> os.replace`）+ 哈希链审计日志（`src/data/audit-log.ndjson`）
- 云端定时调度：[.github/workflows/daily-update.yml](.github/workflows/daily-update.yml)（`*/10 * * * *`）
- 本地 / VPS 10 分钟守护脚本：[scripts/enterprise-10m-sync.ps1](scripts/enterprise-10m-sync.ps1)

```powershell
# 本地单次同步、校验并推送到 GitHub
.\scripts\enterprise-10m-sync.ps1 -Once

# 本地每 10 分钟循环运行
.\scripts\enterprise-10m-sync.ps1
```
