"""AIKJX.com 每日 AI 情报自动采集与校验脚本（Python 标准库实现，零额外依赖）。

遵循禁假成功纪律：
- 未配置 AIKJX_LLM_API_KEY 时如实标记为 auto-rss 模式，绝不伪造 AI 摘要。
- 抓取或解析异常时在 src/data/sync-status.json 如实记录 error/skipped 状态。
"""

from __future__ import annotations

import argparse
import datetime as dt
import html
import json
import os
import re
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple


ROOT = Path(__file__).resolve().parent.parent
RADAR_PATH = ROOT / "src" / "data" / "radar.json"
STATUS_PATH = ROOT / "src" / "data" / "sync-status.json"
RSS_PATH = ROOT / "public" / "rss.xml"

DEFAULT_SOURCES = [
    {
        "name": "vLLM Releases",
        "kind": "github-releases",
        "domain": "ai-infra",
        "project": "vllm-project/vllm",
        "url": "https://github.com/vllm-project/vllm/releases.atom",
    },
    {
        "name": "Tailwind CSS Releases",
        "kind": "github-releases",
        "domain": "frontend",
        "project": "tailwindlabs/tailwindcss",
        "url": "https://github.com/tailwindlabs/tailwindcss/releases.atom",
    },
    {
        "name": "uv Releases",
        "kind": "github-releases",
        "domain": "open-source",
        "project": "astral-sh/uv",
        "url": "https://github.com/astral-sh/uv/releases.atom",
    },
    {
        "name": "arXiv cs.AI",
        "kind": "arxiv-rss",
        "domain": "math-physics",
        "project": "arXiv cs.AI",
        "url": "https://rss.arxiv.org/rss/cs.AI",
    },
]

BREAKING_KEYWORDS = ("breaking", "deprecated", "removed", "incompatible", "migration", "破坏性")
SECURITY_KEYWORDS = ("cve-", "security", "vulnerability", "xss", "rce", "auth bypass", "漏洞")
PRICING_KEYWORDS = ("pricing", "price", "billing", "discount", "quota", "调价", "计费")


def strip_html(raw: str) -> str:
    text = re.sub(r"<[^>]+>", " ", raw or "")
    text = html.unescape(text)
    return re.sub(r"\s+", " ", text).strip()


def classify_severity(title: str, summary: str, kind: str) -> str:
    hay = f"{title} {summary}".lower()
    if any(k in hay for k in SECURITY_KEYWORDS):
        return "security"
    if any(k in hay for k in BREAKING_KEYWORDS):
        return "breaking"
    if any(k in hay for k in PRICING_KEYWORDS):
        return "pricing"
    if kind == "arxiv-rss":
        return "paper"
    return "release"


def parse_feed_xml(xml_text: str, source: Dict[str, str], limit: int = 3) -> List[Dict[str, Any]]:
    root = ET.fromstring(xml_text)
    entries: List[Dict[str, Any]] = []

    # Atom (<feed><entry>)
    atom_ns = "{http://www.w3.org/2005/Atom}"
    atom_entries = root.findall(f"{atom_ns}entry")
    if atom_entries:
        for entry in atom_entries[:limit]:
            title = (entry.findtext(f"{atom_ns}title") or "").strip()
            link_el = entry.find(f"{atom_ns}link")
            link = link_el.attrib.get("href", "") if link_el is not None else ""
            updated = (entry.findtext(f"{atom_ns}updated") or "")[:10]
            content = strip_html(entry.findtext(f"{atom_ns}content") or "")[:240]
            if not title or not link:
                continue
            entries.append(_build_signal(source, title, content, link, updated))
        return entries

    # RSS 2.0 (<rss><channel><item>)
    for item in root.findall("./channel/item")[:limit]:
        title = (item.findtext("title") or "").strip()
        link = (item.findtext("link") or "").strip()
        desc = strip_html(item.findtext("description") or "")[:240]
        pub = (item.findtext("pubDate") or "")[:16]
        date_str = _normalize_date(pub)
        if not title or not link:
            continue
        entries.append(_build_signal(source, title, desc, link, date_str))
    return entries


def _normalize_date(raw: str) -> str:
    if re.match(r"^\d{4}-\d{2}-\d{2}", raw):
        return raw[:10]
    return dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d")


def _build_signal(
    source: Dict[str, str], title: str, summary: str, link: str, published_at: str
) -> Dict[str, Any]:
    slug = re.sub(r"[^a-z0-9]+", "-", f"{source['project']}-{title}".lower()).strip("-")[:48]
    severity = classify_severity(title, summary, source["kind"])
    clean_summary = summary or f"来自 {source['name']} 的一手更新，请点击来源查看完整说明。"
    return {
        "id": f"auto-{slug}",
        "title": f"[{source['project']}] {title}",
        "summary": clean_summary,
        "severity": severity,
        "domain": source["domain"],
        "project": source["project"],
        "version": title.split()[0][:24] if source["kind"] == "github-releases" else "Latest",
        "publishedAt": published_at or dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d"),
        "sourceName": source["name"],
        "sourceUrl": link,
        "tags": [source["project"], source["kind"]],
        "confidence": "verified-primary",
        "diff": {
            "before": "历史基线版本（详见对应项目上一版 Release / 论文记录）",
            "after": clean_summary,
            "impactScope": f"关注 {source['project']} 的研发、运维或研究者",
        },
        "actionChecklist": [
            "核对一手来源链接中的完整 Release Notes / 摘要",
            "在测试环境验证兼容性后再同步至生产配置",
        ],
    }


def enrich_with_llm(signal: Dict[str, Any]) -> Tuple[Dict[str, Any], bool]:
    """当显式配置 AIKJX_LLM_API_KEY 时调用 OpenAI 兼容接口提炼中文摘要；否则如实跳过。"""
    api_key = os.environ.get("AIKJX_LLM_API_KEY", "").strip()
    base_url = os.environ.get("AIKJX_LLM_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    model = os.environ.get("AIKJX_LLM_MODEL", "gpt-4o-mini")
    if not api_key:
        return signal, False

    prompt = (
        "请用简洁中文总结下面这条技术更新，输出严格 JSON，包含 summary, before, after, impactScope 四个字符串字段：\n"
        f"标题: {signal['title']}\n内容: {signal['summary']}"
    )
    body = json.dumps(
        {
            "model": model,
            "messages": [{"role": "user", "content": prompt}],
            "temperature": 0.2,
            "response_format": {"type": "json_object"},
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        f"{base_url}/chat/completions",
        data=body,
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {api_key}"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
        content = payload["choices"][0]["message"]["content"]
        parsed = json.loads(content)
        if isinstance(parsed.get("summary"), str) and parsed["summary"].strip():
            signal["summary"] = parsed["summary"].strip()
            signal["confidence"] = "ai-extracted"
        for k in ("before", "after", "impactScope"):
            if isinstance(parsed.get(k), str) and parsed[k].strip():
                signal["diff"][k] = parsed[k].strip()
        return signal, True
    except Exception:
        return signal, False


def fetch_url(url: str, timeout: int = 15) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "AIKJX-Daily-Radar/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", errors="replace")


def merge_signals(existing: List[Dict[str, Any]], incoming: List[Dict[str, Any]], max_items: int = 40) -> List[Dict[str, Any]]:
    seen_urls = {item.get("sourceUrl") for item in existing}
    seen_ids = {item.get("id") for item in existing}
    added: List[Dict[str, Any]] = []
    for item in incoming:
        if item.get("sourceUrl") in seen_urls or item.get("id") in seen_ids:
            continue
        seen_urls.add(item.get("sourceUrl"))
        seen_ids.add(item.get("id"))
        added.append(item)
    merged = added + existing
    return merged[:max_items]


def render_rss(signals: List[Dict[str, Any]]) -> str:
    now_rfc = dt.datetime.now(dt.timezone.utc).strftime("%a, %d %b %Y %H:%M:%S GMT")
    items_xml = []
    for sig in signals[:20]:
        title = html.escape(sig.get("title", ""))
        link = html.escape(sig.get("sourceUrl", "https://aikjx.com"))
        desc = html.escape(sig.get("summary", ""))
        guid = html.escape(sig.get("id", link))
        items_xml.append(
            f"    <item>\n"
            f"      <title>{title}</title>\n"
            f"      <link>{link}</link>\n"
            f"      <guid isPermaLink=\"false\">{guid}</guid>\n"
            f"      <description>{desc}</description>\n"
            f"    </item>"
        )
    return (
        "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n"
        "<rss version=\"2.0\">\n"
        "  <channel>\n"
        "    <title>AIKJX.com · 软件生态与 AI 基础设施情报雷达</title>\n"
        "    <link>https://aikjx.com</link>\n"
        "    <description>每日 AI 自动更新的破坏性变更、开源工具与数理科技情报</description>\n"
        f"    <lastBuildDate>{now_rfc}</lastBuildDate>\n"
        + "\n".join(items_xml)
        + "\n  </channel>\n"
        "</rss>\n"
    )


def run_sync(dry_run: bool = False, offline: bool = False) -> Dict[str, Any]:
    existing: List[Dict[str, Any]] = json.loads(RADAR_PATH.read_text(encoding="utf-8"))
    now_iso = dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat()
    incoming: List[Dict[str, Any]] = []
    source_reports: List[Dict[str, Any]] = []
    llm_used = False

    for src in DEFAULT_SOURCES:
        if offline:
            source_reports.append(
                {
                    "name": src["name"],
                    "kind": src["kind"],
                    "status": "skipped",
                    "fetchedCount": 0,
                    "lastCheckedAt": now_iso,
                    "note": "offline 模式跳过网络抓取",
                }
            )
            continue
        try:
            xml_text = fetch_url(src["url"])
            parsed = parse_feed_xml(xml_text, src, limit=2)
            for item in parsed:
                enriched, used = enrich_with_llm(item)
                llm_used = llm_used or used
                incoming.append(enriched)
            source_reports.append(
                {
                    "name": src["name"],
                    "kind": src["kind"],
                    "status": "ok",
                    "fetchedCount": len(parsed),
                    "lastCheckedAt": now_iso,
                    "note": "抓取与解析成功",
                }
            )
        except (urllib.error.URLError, ET.ParseError, OSError) as exc:
            source_reports.append(
                {
                    "name": src["name"],
                    "kind": src["kind"],
                    "status": "error",
                    "fetchedCount": 0,
                    "lastCheckedAt": now_iso,
                    "note": f"抓取失败: {exc}",
                }
            )

    merged = merge_signals(existing, incoming)
    any_ok = any(r["status"] == "ok" for r in source_reports)
    status_report = {
        "lastRunAt": now_iso,
        "mode": "llm-enriched" if llm_used else ("auto-rss" if any_ok else "seed"),
        "executionReady": any_ok or bool(existing),
        "summaryNote": (
            "已完成自动信源巡检与摘要提炼。"
            if llm_used
            else "已完成自动 RSS/Atom 信源巡检（未配置 AIKJX_LLM_API_KEY，保留一手原文摘要）。"
            if any_ok
            else "未执行线上抓取或全部信源不可达，保持现有已核验数据不覆盖。"
        ),
        "sources": source_reports,
    }

    if not dry_run:
        if incoming:
            RADAR_PATH.write_text(json.dumps(merged, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        STATUS_PATH.write_text(json.dumps(status_report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        RSS_PATH.parent.mkdir(parents=True, exist_ok=True)
        RSS_PATH.write_text(render_rss(merged), encoding="utf-8")

    return status_report


def main() -> None:
    parser = argparse.ArgumentParser(description="AIKJX 每日情报采集与更新脚本")
    parser.add_argument("--dry-run", action="store_true", help="只输出巡检结果，不写入文件")
    parser.add_argument("--offline", action="store_true", help="离线验证模式，不发起网络请求")
    args = parser.parse_args()
    report = run_sync(dry_run=args.dry_run, offline=args.offline)
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
