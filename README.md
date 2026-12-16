# AIKJX.com · 软件生态与 AI 基础设施情报网 (`aikjx-intel`)

> **定位**：面向未来 30 年可持续运营的 **AI 自动化情报与数理科技学习平台**。  
> 核心技术栈：**React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + Lucide Icons + Python 每日自动采集管线 + GitHub Actions**。

## 核心模块

1. **今日情报雷达 (`RadarView`)**：聚焦大模型 API 调价、框架破坏性变更、开源重要发布与安全基线，每条附 `Before → After` 结构化 Diff、迁移命令与一手来源链接。
2. **开源工具实战库 (`ToolsView`)**：精选 AI 推理引擎、系统调优、开发基建工具，含一键复制安装命令、实操建议与已知局限。
3. **数理 × AI 常青知识图谱 (`LearnGraphView`)**：交互式 SVG 依赖图谱，打通线性代数、信息论、统计物理、Scaling Laws 与分布式审计系统的 30 年底层规律。
4. **监控与商业化订阅 (`WatchView`)**：自定义技术栈监控清单，生成 MCP Server / Webhook / RSS 订阅配置，配套 Free / Pro / Team 分层订阅体系。
5. **实测交流区 (`TalkView`)**：关联情报与工具的工程实测经验记录。

## 本地开发与验证

```bash
pnpm install
pnpm run test
pnpm run build
pnpm run dev
```

## AI 每日自动更新管线

- 采集脚本：[updater/daily_sync.py](updater/daily_sync.py)（纯 Python 标准库实现，遵循禁假成功纪律）
- 自动调度：[.github/workflows/daily-update.yml](.github/workflows/daily-update.yml)（每日北京时间 06:00 自动执行）
- 环境变量（可选，在 GitHub Repo Secrets 中配置即可启用 LLM 摘要提炼）：
  - `AIKJX_LLM_API_KEY`
  - `AIKJX_LLM_BASE_URL`
  - `AIKJX_LLM_MODEL`

```bash
python -m unittest discover -s tests -p "test_*.py"
python updater/daily_sync.py --dry-run --offline
```
