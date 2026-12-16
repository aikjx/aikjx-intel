"""AI科级星 · 社交网络热议与 AI 自动搜索分析引擎（合规公开 API + ddgs 开源检索）。

仅采集官方公开 API 与合法 RSS/JSON 接口（Hacker News / HuggingFace / Lobsters / Mastodon / V2EX）
及开源 ddgs 元搜索，绝不绕过验证码、付费墙或私有登录态。
"""

from __future__ import annotations

import argparse
import datetime as dt
import html
import json
import os
import re
import time
from pathlib import Path
from typing import Any, Dict, List, Tuple

try:
    import httpx
except ImportError:  # pragma: no cover
    httpx = None

try:
    from ddgs import DDGS
except ImportError:  # pragma: no cover
    try:
        from duckduckgo_search import DDGS
    except ImportError:  # pragma: no cover
        DDGS = None


ROOT = Path(__file__).resolve().parent.parent
SOCIAL_PATH = ROOT / "src" / "data" / "social-pulse.json"

TOPIC_RULES: List[Tuple[str, Tuple[str, ...], str]] = [
    (
        "AI Agent 与编程自治",
        ("agent", "claude", "codex", "cursor", "mcp", "coding", "workflow", "vibecod", "智能体", "编程", "代码"),
        "开发者正在激烈讨论 AI 辅助编程（Vibe Coding）的团队代码可维护性、AI PR 治理与自治 Agent 沙盒。",
    ),
    (
        "大模型与本地开源算力",
        ("llm", "qwen", "deepseek", "gpt", "gemini", "vllm", "ollama", "gpu", "open-weight", "openpilot", "model", "token", "开源", "大模型"),
        "社区集中讨论开放权重保护法案、PyTorch 免引擎适配加速推理、长上下文与端侧/具身落地。",
    ),
    (
        "数学、物理与硬核科学",
        ("math", "physics", "quantum", "lean", "theorem", "arxiv", "proof", "material", "robotics", "数学", "物理", "证明"),
        "基于物理仿真的机器人学习（AGX Cave）、Lean 形式化验证与 AI 科研预印本加速产出，学界同步强调独立复核。",
    ),
    (
        "隐私、安全与合规治理",
        ("security", "privacy", "cve", "zero-day", "cryptography", "license", "gpl", "audit", "compliance", "auth", "安全", "隐私", "合规"),
        "零日漏洞披露机制、后量子/基础密码学性能、供应链锁版本与开源许可证审计持续成为高热焦点。",
    ),
    (
        "软件工程与基础架构",
        ("rust", "linux", "database", "postgres", "sqlite", "docker", "vite", "tailwind", "react", "golang", "架构", "数据库"),
        "一线工程师持续关注系统级性能、Rust/Go 工程实践、轻量架构与工具链稳定性。",
    ),
]


def strip_html(raw: str) -> str:
    text = re.sub(r"<[^>]+>", " ", raw or "")
    return re.sub(r"\s+", " ", html.unescape(text)).strip()


def classify_topic(text: str) -> str:
    low = text.lower()
    best_topic = "科技与效率泛谈"
    best_hits = 0
    for topic, kws, _ in TOPIC_RULES:
        hits = 0
        for k in kws:
            if k.isascii() and len(k) <= 4:
                if re.search(rf"\b{re.escape(k)}\b", low):
                    hits += 1
            elif k in low:
                hits += 1
        if hits > best_hits:
            best_hits = hits
            best_topic = topic
    return best_topic


def _http_get_json(url: str, timeout: float = 12.0) -> Any:
    proxy = os.environ.get("AIKJX_HTTP_PROXY") or os.environ.get("HTTPS_PROXY") or os.environ.get("HTTP_PROXY")
    headers = {"User-Agent": "AIKJX-SocialPulse/1.0 (https://aikjx.com; public-api-reader)"}
    if httpx is not None:
        with httpx.Client(proxy=proxy or None, timeout=timeout, follow_redirects=True, headers=headers) as client:
            resp = client.get(url)
            resp.raise_for_status()
            return resp.json()
    import urllib.request
    handlers = [urllib.request.ProxyHandler({"http": proxy, "https": proxy})] if proxy else []
    opener = urllib.request.build_opener(*handlers)
    req = urllib.request.Request(url, headers=headers)
    with opener.open(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8", errors="replace"))


def fetch_hacker_news(limit: int = 8) -> List[Dict[str, Any]]:
    data = _http_get_json("https://hn.algolia.com/api/v1/search?tags=front_page")
    posts: List[Dict[str, Any]] = []
    for hit in (data.get("hits") or [])[:limit]:
        title = (hit.get("title") or "").strip()
        url = (hit.get("url") or f"https://news.ycombinator.com/item?id={hit.get('objectID')}").strip()
        if not title or not url.startswith("https://"):
            continue
        pts = int(hit.get("points") or 0)
        comments = int(hit.get("num_comments") or 0)
        posts.append(
            {
                "id": f"hn-{hit.get('objectID')}",
                "platform": "Hacker News",
                "title": title,
                "summary": f"HN 首页热议（{pts} 赞 / {comments} 条评论），聚焦全球一线工程与 AI 实战讨论。",
                "url": url,
                "topic": classify_topic(title),
                "engagementScore": pts + comments * 2,
                "publishedAt": (hit.get("created_at") or "")[:10] or dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d"),
            }
        )
    return posts


def fetch_huggingface_papers(limit: int = 6) -> List[Dict[str, Any]]:
    data = _http_get_json("https://huggingface.co/api/daily_papers")
    posts: List[Dict[str, Any]] = []
    for item in (data or [])[:limit]:
        paper = item.get("paper") or {}
        pid = paper.get("id") or ""
        title = (paper.get("title") or item.get("title") or "").strip()
        if not title or not pid:
            continue
        upvotes = int(paper.get("upvotes") or 0)
        summary = strip_html(paper.get("summary") or "")[:180]
        posts.append(
            {
                "id": f"hf-{pid}",
                "platform": "HuggingFace",
                "title": title,
                "summary": summary or "Hugging Face Daily Papers 社区高赞论文。",
                "url": f"https://huggingface.co/papers/{pid}",
                "topic": classify_topic(f"{title} {summary}"),
                "engagementScore": upvotes * 5,
                "publishedAt": (item.get("publishedAt") or "")[:10] or dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d"),
            }
        )
    return posts


def fetch_lobsters(limit: int = 5) -> List[Dict[str, Any]]:
    data = _http_get_json("https://lobste.rs/hottest.json")
    posts: List[Dict[str, Any]] = []
    for item in (data or [])[:limit]:
        title = (item.get("title") or "").strip()
        url = (item.get("url") or item.get("short_id_url") or "").strip()
        if not title or not url.startswith("https://"):
            continue
        score = int(item.get("score") or 0)
        comments = int(item.get("comment_count") or 0)
        tags = ", ".join(item.get("tags") or [])
        posts.append(
            {
                "id": f"lob-{item.get('short_id')}",
                "platform": "Lobsters",
                "title": title,
                "summary": f"Lobsters 硬核系统社区讨论（标签: {tags or 'tech'}，{score} 分 / {comments} 评论）。",
                "url": url,
                "topic": classify_topic(f"{title} {tags}"),
                "engagementScore": score * 3 + comments * 2,
                "publishedAt": (item.get("created_at") or "")[:10] or dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d"),
            }
        )
    return posts


def fetch_v2ex(limit: int = 6) -> List[Dict[str, Any]]:
    data = _http_get_json("https://www.v2ex.com/api/topics/hot.json")
    posts: List[Dict[str, Any]] = []
    for item in (data or [])[:limit]:
        title = (item.get("title") or "").strip()
        url = (item.get("url") or "").strip()
        if not title or not url.startswith("https://"):
            continue
        replies = int(item.get("replies") or 0)
        node_title = (item.get("node") or {}).get("title") or "综合"
        content = strip_html(item.get("content") or "")[:150]
        posts.append(
            {
                "id": f"v2-{item.get('id')}",
                "platform": "V2EX",
                "title": title,
                "summary": content or f"V2EX「{node_title}」节点热门讨论（{replies} 条回复）。",
                "url": url,
                "topic": classify_topic(f"{title} {node_title} {content}"),
                "engagementScore": replies * 2,
                "publishedAt": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d"),
            }
        )
    return posts


def fetch_mastodon_trends(limit: int = 4) -> List[Dict[str, Any]]:
    data = _http_get_json("https://mastodon.social/api/v1/trends/statuses")
    posts: List[Dict[str, Any]] = []
    for item in (data or [])[:limit]:
        url = (item.get("url") or "").strip()
        text = strip_html(item.get("content") or "")
        if not text or not url.startswith("https://"):
            continue
        favs = int(item.get("favourites_count") or 0)
        reblogs = int(item.get("reblogs_count") or 0)
        posts.append(
            {
                "id": f"masto-{item.get('id')}",
                "platform": "Mastodon",
                "title": text[:88] + ("..." if len(text) > 88 else ""),
                "summary": text[:200],
                "url": url,
                "topic": classify_topic(text),
                "engagementScore": favs + reblogs * 2,
                "publishedAt": (item.get("created_at") or "")[:10] or dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d"),
            }
        )
    return posts


def fetch_ddgs_search(limit: int = 5) -> List[Dict[str, Any]]:
    if DDGS is None:
        raise RuntimeError("ddgs 未安装")
    proxy = os.environ.get("AIKJX_HTTP_PROXY") or os.environ.get("HTTPS_PROXY") or os.environ.get("HTTP_PROXY")
    queries = ["AI agents coding December 2026 discussion", "open source LLM local inference 2026"]
    posts: List[Dict[str, Any]] = []
    ddgs = DDGS(proxy=proxy or None, timeout=12)
    for idx, q in enumerate(queries):
        results = list(ddgs.text(q, max_results=3))
        for j, res in enumerate(results):
            title = (res.get("title") or "").strip()
            href = (res.get("href") or "").strip()
            body = (res.get("body") or "").strip()
            if not title or not href.startswith("https://"):
                continue
            posts.append(
                {
                    "id": f"ddgs-{idx}-{j}",
                    "platform": "AI Search",
                    "title": title,
                    "summary": body[:180] or "开源元搜索实时发现的热门技术讨论。",
                    "url": href,
                    "topic": classify_topic(f"{title} {body}"),
                    "engagementScore": 40 - j * 5,
                    "publishedAt": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d"),
                }
            )
            if len(posts) >= limit:
                return posts
    return posts


def build_clusters(posts: List[Dict[str, Any]]) -> Tuple[List[Dict[str, Any]], str]:
    total = max(len(posts), 1)
    counts: Dict[str, int] = {}
    words_by_topic: Dict[str, List[str]] = {}
    takeaway_map = {t: desc for t, _, desc in TOPIC_RULES}
    takeaway_map["科技与效率泛谈"] = "围绕日常开发效率、工具体验与职场/行业观察的自由讨论。"

    for p in posts:
        tp = p["topic"]
        counts[tp] = counts.get(tp, 0) + 1
        tokens = re.findall(r"[A-Za-z][A-Za-z0-9\-\.]{2,}", p["title"])
        words_by_topic.setdefault(tp, []).extend(tokens[:3])

    clusters: List[Dict[str, Any]] = []
    for tp, cnt in sorted(counts.items(), key=lambda kv: -kv[1]):
        kws = list(dict.fromkeys(words_by_topic.get(tp, [])))[:5]
        clusters.append(
            {
                "topic": tp,
                "count": cnt,
                "sharePct": round(cnt * 100 / total),
                "takeaway": takeaway_map.get(tp, ""),
                "keywords": kws,
            }
        )

    if clusters:
        top = clusters[0]
        overall = (
            f"本轮从公开社交与科研社区抓取 {len(posts)} 条实时讨论："
            f"最高关注聚焦在『{top['topic']}』（占比 {top['sharePct']}%），"
            f"核心议题集中在自主编程 Agent、开源推理降本、形式化验证与工程可靠性。"
        )
    else:
        overall = "暂未获取到实时社交讨论条目，保留当前基线视图。"
    return clusters, overall


def run_social_pulse(dry_run: bool = False, offline: bool = False) -> Dict[str, Any]:
    now_utc = dt.datetime.now(dt.timezone.utc).replace(microsecond=0)
    now_iso = now_utc.isoformat()
    run_id = f"social-{now_utc.strftime('%Y%m%dT%H%M%SZ')}"

    fetchers = [
        ("Hacker News", fetch_hacker_news),
        ("HuggingFace", fetch_huggingface_papers),
        ("Lobsters", fetch_lobsters),
        ("V2EX", fetch_v2ex),
        ("Mastodon", fetch_mastodon_trends),
        ("AI Search (ddgs)", fetch_ddgs_search),
    ]

    all_posts: List[Dict[str, Any]] = []
    source_health: List[Dict[str, Any]] = []

    for name, fn in fetchers:
        if offline:
            source_health.append(
                {
                    "platform": name,
                    "status": "skipped",
                    "fetchedCount": 0,
                    "latencyMs": 0,
                    "note": "offline 模式跳过网络抓取",
                }
            )
            continue
        t0 = time.monotonic()
        try:
            items = fn()
            ms = int((time.monotonic() - t0) * 1000)
            all_posts.extend(items)
            source_health.append(
                {
                    "platform": name,
                    "status": "ok",
                    "fetchedCount": len(items),
                    "latencyMs": ms,
                    "note": f"合规公开接口抓取成功（{ms}ms）",
                }
            )
        except Exception as exc:
            ms = int((time.monotonic() - t0) * 1000)
            source_health.append(
                {
                    "platform": name,
                    "status": "error",
                    "fetchedCount": 0,
                    "latencyMs": ms,
                    "note": f"抓取异常已隔离: {str(exc)[:120]}",
                }
            )

    all_posts.sort(key=lambda x: -int(x.get("engagementScore", 0)))
    clusters, overall = build_clusters(all_posts)
    any_ok = any(s["status"] == "ok" for s in source_health)

    if not any_ok and SOCIAL_PATH.exists():
        existing = json.loads(SOCIAL_PATH.read_text(encoding="utf-8"))
        existing["runId"] = run_id
        existing["generatedAt"] = now_iso
        existing["sources"] = source_health
        return existing

    report = {
        "runId": run_id,
        "generatedAt": now_iso,
        "mode": "auto-social" if any_ok else "seed",
        "overallTakeaway": overall,
        "clusters": clusters,
        "posts": all_posts[:28],
        "sources": source_health,
    }

    if not dry_run and any_ok:
        SOCIAL_PATH.parent.mkdir(parents=True, exist_ok=True)
        tmp = SOCIAL_PATH.with_suffix(".json.tmp")
        tmp.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        os.replace(tmp, SOCIAL_PATH)

    return report


def main() -> None:
    parser = argparse.ArgumentParser(description="AI科级星 社交热议与 AI 搜索分析器")
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--offline", action="store_true")
    args = parser.parse_args()
    out = run_social_pulse(dry_run=args.dry_run, offline=args.offline)
    print(json.dumps(out, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
