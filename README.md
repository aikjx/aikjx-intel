# AI科级星 (AIKJX.com) · 每个人的 AI 科技星球

> **定位（默认简体中文，支持右上角 `中 / EN` 一键切换）**  
> **AI科级星** 是 **每个人的 AI 科技星球**——一个由 AI 自动化驱动的最新技术内容监控、实战教程落地与交流网站：  
> - **AI 自动化**：Rust 高性能引擎（`SimHash LSH` / `Okapi BM25` / `Aho-Corasick` / `SQLite WAL`）每 10 分钟自动巡检 AI、世界模型、硬件芯片、科技、物理、数学一手信源与社交热议，通过合规验证闸门后自动写入 Git 历史并更新站点。  
> - **全维度全链路监控**：贯通 `数学基础 → 物理材料 → AI 硬件与芯片（GPU/ASIC/HBM）→ 世界模型与具身智能（Genie/Cosmos/JEPA/LeRobot）→ 大模型与 Agent → Rust 工程合规`。  
> - **教程落地**：提供核心 AI 网站与开源工具大全、一键安装/迁移命令、避坑清单，以及 AI × 数学 × 物理核心原理图谱与可运行代码。  
> - **技术交流**：内置关联监控与教程主题的实测反馈区，沉淀可复核的一手工程经验。
>
> **English Summary**: *AIKJX.com* is **an AI Tech Planet for Everyone** — an AI-automated technology monitoring, hands-on tutorial implementation, and community discussion platform (defaults to Simplified Chinese with an instant `中 / EN` language switcher), powered by a Rust core engine and Git-audited 10-minute sync.

## Rust 高性能核心引擎 (`crates/`)

- **64-bit SimHash + 7×9-bit 抽屉原理 LSH 索引**（[simhash.rs](crates/aikjx-core/src/algo/simhash.rs)）：汉明距离 `<= 6` 零漏检近重过滤，免疫标点与虚词差异。
- **Okapi BM25 混合检索引擎**（[bm25.rs](crates/aikjx-core/src/algo/bm25.rs)）：中英文双元组分词倒排索引 + 热度融合排序。
- **纯 Rust Aho-Corasick 自动机合规扫描**（[ac_compliance.rs](crates/aikjx-core/src/algo/ac_compliance.rs)）：单遍 O(N) 线性扫描 PII/密钥前缀、HTTPS 公开源与依赖许可证。
- **SQLite WAL 事务存储 + Rayon 并发采集**（[store/mod.rs](crates/aikjx-core/src/store/mod.rs)、[feed/mod.rs](crates/aikjx-core/src/feed/mod.rs)）：并发抓取、连续失败 3 次熔断、原子快照导出、SHA-256 哈希链审计账本。

```bash
cargo test --workspace
cargo clippy --workspace --all-targets -- -D warnings
cargo run --release -p aikjx-cli -- bench --docs 10000
cargo run --release -p aikjx-cli -- sync
cargo run --release -p aikjx-cli -- search "Lean 4"
cargo run --release -p aikjx-cli -- serve --port 8788
```

## 核心板块

1. **12 月融合情报雷达 (`RadarView`)**：2026 年 12 月最新 AI（GPT-6.3 Astra、Qwen4、DeepSeek-V4.1-Flash、MiniMax M4、MicroVM Durable Execution）、数学（Lean 4 形式化证明浪潮）、物理（磷化铌纳米互连、反向音爆、时空涨落）与工程破坏性变更。
2. **每个人的 AI 工具与网站大全 (`ToolsView`)**：收录 ChatGPT、Claude / Claude Code、Gemini、DeepSeek、通义千问、Kimi、Perplexity、Hugging Face、Antigravity / Cursor / Windsurf、Dify & n8n、arXiv / Lean 4、Wolfram Alpha / Semantic Scholar、vLLM / Ollama、ComfyUI、LeRobot、SGLang & Triton、Lenovo Legion Toolkit、UXTU、WinDirStat、System Informer、uv。
3. **数理 × AI 核心原理图谱 (`LearnGraphView`)**：交互式 SVG 图谱串联线性代数、香农熵、热力学扩散、Scaling Laws、JEPA 世界模型、HBM Roofline 内存墙与分布式哈希链审计。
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
