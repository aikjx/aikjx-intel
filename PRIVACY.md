# AI科级星 (AIKJX.com) · 数据采集与隐私合规说明

1. **只采集公开官方接口与开放订阅源**：
   - 技术与科研订阅：GitHub Releases Atom、arXiv RSS、Physics World RSS。
   - 社交社区讨论：Hacker News 官方 Algolia API、Hugging Face Daily Papers 公开 API、Lobsters 公开 JSON、Mastodon 公开趋势接口、V2EX 公开热帖接口及开源 `duckduckgo-search`（遵守速率限制，不绕过验证码、不抓取私有登录态或受限内容）。
2. **零个人隐私存储**：
   - 自动化管线仅提取公开帖子标题、链接、话题分类与热度计数，不采集个人邮箱、手机号、私信或非公开个人主页信息。
   - 本地浏览器的「我的监控列表」「实测交流笔记」与「明暗主题偏好」仅保存在用户本地 `localStorage`，不向服务端上传个人行为追踪数据。
3. **上传前强制合规闸门（`updater/compliance_gate.py`）**：
   - 每次自动提交与推送前必须通过三项校验：HTTPS 公开信源校验、PII/密钥防泄漏扫描、依赖许可证（MIT/BSD/Apache-2.0，排除 GPL 传染依赖）校验。
   - 配合仓内 `IPGuard`（`ip-compliance`）定期扫描项目根许可证与合规风险信号。
