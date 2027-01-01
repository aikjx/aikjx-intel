# AIKJX 外部只读触发器（Cloudflare Worker Cron）

## 作用

GitHub Actions 的 `schedule` 在免费仓库上触发稀疏（实测数小时一次），无法稳定 10 分钟节奏。
本 Worker 只做一件事：按 `*/10 * * * *` 调用 GitHub `workflow_dispatch` 触发 `daily-update.yml`。
它**不写任何数据、不提交、不部署**；`daily-update.yml` 仍是唯一写入者。

## 组成

| 项 | 值 |
| --- | --- |
| Worker 名 | `aikjx-dispatch` |
| 调度 | `*/10 * * * *`（Cloudflare Cron） |
| 目标仓库 | `aikjx/aikjx-intel` |
| 目标工作流 | `daily-update.yml`（ref `main`） |
| 所需 Secret | `GITHUB_TOKEN`（能对目标仓库调用 Actions 的令牌） |
| 对外入口 | 仅 `fetch` 返回固定文本，不暴露任何写入面 |

## 部署

```bash
cd ops/dispatch-worker
wrangler deploy
printf '%s' "$GITHUB_TOKEN" | wrangler secret put GITHUB_TOKEN
```

## 验证

```bash
# 手动触发一次 workflow_dispatch（不经过 Worker 也可验证令牌与工作流）
curl -sS -o /dev/null -w '%{http_code}\n' -X POST \
  -H "Authorization: Bearer $GITHUB_TOKEN" \
  -H "Accept: application/vnd.github+json" \
  https://api.github.com/repos/aikjx/aikjx-intel/actions/workflows/daily-update.yml/dispatches \
  -d '{"ref":"main"}'

# 查看 Worker 与最近运行
wrangler deployments list --name aikjx-dispatch
```

## 注意

- 建议把 `GITHUB_TOKEN` 换成仅对 `aikjx/aikjx-intel` 有 **Actions: write** 权限的 fine-grained PAT，避免使用带 `repo` 全权限的经典令牌。
- `daily-update.yml` 的 `concurrency.group=aikjx-enterprise-sync`（`cancel-in-progress: false`）保证外部触发与 GitHub 自带定时不会并发写数据。
