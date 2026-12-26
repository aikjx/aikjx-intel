"""AI科级星 (AIKJX.com) 企业级 10 分钟情报采集、Git 历史归档与哈希链审计引擎。

企业级处理纪律：
1. 并发锁文件 (updater/.sync.lock) 防止 10 分钟定时任务重叠写入。
2. 单信源隔离 + 连续失败熔断器 (consecutiveErrors >= 3 自动熔断跳过)。
3. SHA-256 内容指纹幂等去重，杜绝重复条目与空提交。
4. 原子写入 (.tmp -> os.replace) + 前向哈希链审计日志 (audit-log.ndjson / audit-log.json)。
5. 禁假成功：未配置 AIKJX_LLM_API_KEY 或网络不可达时如实记录状态，绝不编造数据。
"""

from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import html
import json
import os
import re
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any, Dict, List, Tuple


ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "src" / "data"
RADAR_PATH = DATA_DIR / "radar.json"
STATUS_PATH = DATA_DIR / "sync-status.json"
HISTORY_PATH = DATA_DIR / "history-2026-12.json"
AUDIT_NDJSON_PATH = DATA_DIR / "audit-log.ndjson"
AUDIT_JSON_PATH = DATA_DIR / "audit-log.json"
RSS_PATH = ROOT / "public" / "rss.xml"
LOCK_PATH = Path(__file__).resolve().parent / ".sync.lock"

CIRCUIT_THRESHOLD = 3
LOCK_TTL_SECONDS = 900

DEFAULT_SOURCES: List[Dict[str, str]] = [
    {
        "name": "vLLM Releases",
        "kind": "github-releases",
        "domain": "ai-infra",
        "historyCategory": "AI",
        "project": "vllm-project/vllm",
        "url": "https://github.com/vllm-project/vllm/releases.atom",
    },
    {
        "name": "Lean 4 Releases",
        "kind": "github-releases",
        "domain": "math-physics",
        "historyCategory": "数学",
        "project": "leanprover/lean4",
        "url": "https://github.com/leanprover/lean4/releases.atom",
    },
    {
        "name": "uv Releases",
        "kind": "github-releases",
        "domain": "open-source",
        "historyCategory": "科技",
        "project": "astral-sh/uv",
        "url": "https://github.com/astral-sh/uv/releases.atom",
    },
    {
        "name": "Tailwind CSS Releases",
        "kind": "github-releases",
        "domain": "frontend",
        "historyCategory": "科技",
        "project": "tailwindlabs/tailwindcss",
        "url": "https://github.com/tailwindlabs/tailwindcss/releases.atom",
    },
    {
        "name": "arXiv cs.AI",
        "kind": "arxiv-rss",
        "domain": "ai-infra",
        "historyCategory": "AI",
        "project": "arXiv cs.AI",
        "url": "https://rss.arxiv.org/rss/cs.AI",
    },
    {
        "name": "arXiv math.GM",
        "kind": "arxiv-rss",
        "domain": "math-physics",
        "historyCategory": "数学",
        "project": "arXiv Math",
        "url": "https://rss.arxiv.org/rss/math.GM",
    },
    {
        "name": "arXiv physics.gen-ph",
        "kind": "physics-rss",
        "domain": "math-physics",
        "historyCategory": "物理",
        "project": "arXiv Physics",
        "url": "https://rss.arxiv.org/rss/physics.gen-ph",
    },
    {
        "name": "Physics World",
        "kind": "physics-rss",
        "domain": "math-physics",
        "historyCategory": "物理",
        "project": "Physics World",
        "url": "https://physicsworld.com/feed/",
    },
]

BREAKING_KEYWORDS = ("breaking", "deprecated", "removed", "incompatible", "migration", "破坏性")
SECURITY_KEYWORDS = ("cve-", "security", "vulnerability", "xss", "rce", "auth bypass", "漏洞")
PRICING_KEYWORDS = ("pricing", "price", "billing", "discount", "quota", "调价", "计费")


def strip_html(raw: str) -> str:
    text = re.sub(r"<[^>]+>", " ", raw or "")
    text = html.unescape(text)
    return re.sub(r"\s+", " ", text).strip()


def content_fingerprint(source_url: str, title: str) -> str:
    normalized = f"{source_url.strip().lower()}|{title.strip().lower()}"
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()[:16]


def atomic_write_text(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(text, encoding="utf-8")
    os.replace(tmp, path)


def acquire_lock() -> bool:
    if LOCK_PATH.exists():
        age = time.time() - LOCK_PATH.stat().st_mtime
        if age < LOCK_TTL_SECONDS:
            return False
    LOCK_PATH.write_text(str(os.getpid()), encoding="utf-8")
    return True


def release_lock() -> None:
    try:
        if LOCK_PATH.exists():
            LOCK_PATH.unlink()
    except OSError:
        pass


def classify_severity(title: str, summary: str, kind: str) -> str:
    hay = f"{title} {summary}".lower()
    if any(k in hay for k in SECURITY_KEYWORDS):
        return "security"
    if any(k in hay for k in BREAKING_KEYWORDS):
        return "breaking"
    if any(k in hay for k in PRICING_KEYWORDS):
        return "pricing"
    if kind in ("arxiv-rss", "physics-rss"):
        return "paper"
    return "release"


def parse_feed_xml(xml_text: str, source: Dict[str, str], limit: int = 2) -> List[Dict[str, Any]]:
    root = ET.fromstring(xml_text)
    entries: List[Dict[str, Any]] = []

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

    for item in root.findall("./channel/item")[:limit]:
        title = (item.findtext("title") or "").strip()
        link = (item.findtext("link") or "").strip()
        desc = strip_html(item.findtext("description") or "")[:240]
        pub = (item.findtext("pubDate") or "").strip()
        date_str = _normalize_date(pub)
        if not title or not link:
            continue
        entries.append(_build_signal(source, title, desc, link, date_str))
    return entries


def _normalize_date(raw: str) -> str:
    import email.utils

    if re.match(r"^\d{4}-\d{2}-\d{2}", raw):
        return raw[:10]
    try:
        return email.utils.parsedate_to_datetime(raw).astimezone(dt.timezone.utc).strftime("%Y-%m-%d")
    except (TypeError, ValueError, IndexError):
        return dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d")


def _build_signal(
    source: Dict[str, str], title: str, summary: str, link: str, published_at: str
) -> Dict[str, Any]:
    fp = content_fingerprint(link, title)
    severity = classify_severity(title, summary, source["kind"])
    clean_summary = summary or f"来自 {source['name']} 的一手更新，请点击来源查看完整说明。"
    return {
        "id": f"auto-{fp}",
        "title": f"[{source['project']}] {title}",
        "summary": clean_summary,
        "severity": severity,
        "domain": source["domain"],
        "project": source["project"],
        "version": title.split()[0][:24] if source["kind"] == "github-releases" else "Latest",
        "publishedAt": published_at or dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d"),
        "sourceName": source["name"],
        "sourceUrl": link,
        "tags": [source["project"], source["historyCategory"], source["kind"]],
        "confidence": "verified-primary",
        "fusionNote": f"自动归档至『{source['historyCategory']}』频道并通过 SHA-256 指纹去重。",
        "diff": {
            "before": "上一轮已归档基线（见历史时间线或上游 Release）",
            "after": clean_summary,
            "impactScope": f"关注 {source['project']} 的技术与科研用户",
        },
        "actionChecklist": [
            "点击一手信源核对完整原文、数学推导或变更日志",
            "在测试环境验证后再同步到生产依赖",
        ],
        "_historyCategory": source["historyCategory"],
        "_contentHash": fp,
    }


def enrich_with_llm(signal: Dict[str, Any]) -> Tuple[Dict[str, Any], bool]:
    api_key = os.environ.get("AIKJX_LLM_API_KEY", "").strip()
    base_url = os.environ.get("AIKJX_LLM_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    model = os.environ.get("AIKJX_LLM_MODEL", "gpt-4o-mini")
    if not api_key:
        return signal, False

    prompt = (
        "请用简洁中文总结下面这条技术/科研更新，输出严格 JSON，包含 summary, before, after, impactScope, fusionNote 五个字段：\n"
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
        parsed = json.loads(payload["choices"][0]["message"]["content"])
        if isinstance(parsed.get("summary"), str) and parsed["summary"].strip():
            signal["summary"] = parsed["summary"].strip()
            signal["confidence"] = "ai-extracted"
        if isinstance(parsed.get("fusionNote"), str) and parsed["fusionNote"].strip():
            signal["fusionNote"] = parsed["fusionNote"].strip()
        for k in ("before", "after", "impactScope"):
            if isinstance(parsed.get(k), str) and parsed[k].strip():
                signal["diff"][k] = parsed[k].strip()
        return signal, True
    except Exception:
        return signal, False


def fetch_url(url: str, timeout: int = 12) -> str:
    proxy = os.environ.get("AIKJX_HTTP_PROXY") or os.environ.get("HTTPS_PROXY") or os.environ.get("HTTP_PROXY")
    handlers = []
    if proxy:
        handlers.append(urllib.request.ProxyHandler({"http": proxy, "https": proxy}))
    opener = urllib.request.build_opener(*handlers)
    req = urllib.request.Request(url, headers={"User-Agent": "AIKJX-Enterprise-Radar/2.0"})
    with opener.open(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", errors="replace")


def merge_signals(
    existing: List[Dict[str, Any]], incoming: List[Dict[str, Any]], max_items: int = 160
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]], int]:
    seen_urls = {item.get("sourceUrl") for item in existing}
    seen_ids = {item.get("id") for item in existing}
    added: List[Dict[str, Any]] = []
    deduped = 0
    for item in incoming:
        clean_item = {k: v for k, v in item.items() if not k.startswith("_")}
        if clean_item.get("sourceUrl") in seen_urls or clean_item.get("id") in seen_ids:
            deduped += 1
            continue
        seen_urls.add(clean_item.get("sourceUrl"))
        seen_ids.add(clean_item.get("id"))
        added.append(clean_item)
    merged = added + existing
    return merged[:max_items], added, deduped


def append_history(existing_history: List[Dict[str, Any]], added_raw: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    seen_hashes = {h.get("contentHash") for h in existing_history}
    seen_urls = {h.get("sourceUrl") for h in existing_history}
    new_records: List[Dict[str, Any]] = []
    for item in added_raw:
        ch = item.get("_contentHash") or content_fingerprint(item.get("sourceUrl", ""), item.get("title", ""))
        if ch in seen_hashes or item.get("sourceUrl") in seen_urls:
            continue
        seen_hashes.add(ch)
        seen_urls.add(item.get("sourceUrl"))
        date_str = item.get("publishedAt") or dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d")
        new_records.append(
            {
                "id": f"hist-{ch}",
                "date": date_str,
                "month": date_str[:7],
                "category": item.get("_historyCategory", "融合"),
                "title": item.get("title", ""),
                "summary": item.get("summary", ""),
                "verification": item.get("confidence", "verified-primary"),
                "sourceName": item.get("sourceName", ""),
                "sourceUrl": item.get("sourceUrl", ""),
                "contentHash": ch,
            }
        )
    return (new_records + existing_history)[:200]


def append_audit_chain(
    run_id: str, timestamp: str, mode: str, added: int, deduped: int, errors: int
) -> Dict[str, Any]:
    entries: List[Dict[str, Any]] = []
    if AUDIT_JSON_PATH.exists():
        entries = json.loads(AUDIT_JSON_PATH.read_text(encoding="utf-8"))
    prev_hash = entries[0]["hash"] if entries else "0" * 64
    payload = f"{run_id}|{timestamp}|{mode}|{added}|{deduped}|{errors}|{prev_hash}"
    cur_hash = hashlib.sha256(payload.encode("utf-8")).hexdigest()
    record = {
        "runId": run_id,
        "timestamp": timestamp,
        "mode": mode,
        "added": added,
        "deduped": deduped,
        "errors": errors,
        "prevHash": prev_hash,
        "hash": cur_hash,
    }
    updated = [record] + entries[:99]
    atomic_write_text(AUDIT_JSON_PATH, json.dumps(updated, ensure_ascii=False, indent=2) + "\n")
    with AUDIT_NDJSON_PATH.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(record, ensure_ascii=False) + "\n")
    return record


def render_rss(signals: List[Dict[str, Any]]) -> str:
    now_rfc = dt.datetime.now(dt.timezone.utc).strftime("%a, %d %b %Y %H:%M:%S GMT")
    items_xml = []
    for sig in signals[:30]:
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
        "    <title>AI科级星 (AIKJX.com) · 全域 AI 科技物理数学情报网</title>\n"
        "    <link>https://aikjx.com</link>\n"
        "    <description>每 10 分钟企业级自动搜集、Git 历史归档与可审计情报雷达</description>\n"
        f"    <lastBuildDate>{now_rfc}</lastBuildDate>\n"
        + "\n".join(items_xml)
        + "\n  </channel>\n"
        "</rss>\n"
    )


def run_sync(dry_run: bool = False, offline: bool = False, reset_circuit: bool = False) -> Dict[str, Any]:
    if not dry_run and not acquire_lock():
        raise RuntimeError("Sync already in progress (lockfile active)")

    try:
        existing: List[Dict[str, Any]] = json.loads(RADAR_PATH.read_text(encoding="utf-8"))
        existing_history: List[Dict[str, Any]] = (
            json.loads(HISTORY_PATH.read_text(encoding="utf-8")) if HISTORY_PATH.exists() else []
        )
        prev_status: Dict[str, Any] = (
            json.loads(STATUS_PATH.read_text(encoding="utf-8")) if STATUS_PATH.exists() else {}
        )
        prev_err_map = {
            s.get("name"): int(s.get("consecutiveErrors", 0))
            for s in prev_status.get("sources", [])
        }

        now_utc = dt.datetime.now(dt.timezone.utc).replace(microsecond=0)
        now_iso = now_utc.isoformat()
        run_id = f"run-{now_utc.strftime('%Y%m%dT%H%M%SZ')}"

        raw_incoming: List[Dict[str, Any]] = []
        source_reports: List[Dict[str, Any]] = []
        llm_used = False
        error_count = 0

        for src in DEFAULT_SOURCES:
            prev_errs = 0 if reset_circuit else prev_err_map.get(src["name"], 0)
            if offline:
                source_reports.append(
                    {
                        "name": src["name"],
                        "kind": src["kind"],
                        "status": "skipped",
                        "fetchedCount": 0,
                        "latencyMs": 0,
                        "consecutiveErrors": prev_errs,
                        "lastCheckedAt": now_iso,
                        "note": "offline 模式跳过网络抓取",
                    }
                )
                continue

            if prev_errs >= CIRCUIT_THRESHOLD:
                source_reports.append(
                    {
                        "name": src["name"],
                        "kind": src["kind"],
                        "status": "circuit-open",
                        "fetchedCount": 0,
                        "latencyMs": 0,
                        "consecutiveErrors": prev_errs,
                        "lastCheckedAt": now_iso,
                        "note": f"连续失败 {prev_errs} 次已熔断（可加 --reset-circuit 重置）",
                    }
                )
                continue

            t0 = time.monotonic()
            try:
                xml_text = fetch_url(src["url"])
                latency_ms = int((time.monotonic() - t0) * 1000)
                parsed = parse_feed_xml(xml_text, src, limit=2)
                for item in parsed:
                    enriched, used = enrich_with_llm(item)
                    llm_used = llm_used or used
                    raw_incoming.append(enriched)
                source_reports.append(
                    {
                        "name": src["name"],
                        "kind": src["kind"],
                        "status": "ok",
                        "fetchedCount": len(parsed),
                        "latencyMs": latency_ms,
                        "consecutiveErrors": 0,
                        "lastCheckedAt": now_iso,
                        "note": f"抓取成功（{latency_ms}ms）",
                    }
                )
            except (urllib.error.URLError, ET.ParseError, OSError) as exc:
                latency_ms = int((time.monotonic() - t0) * 1000)
                error_count += 1
                source_reports.append(
                    {
                        "name": src["name"],
                        "kind": src["kind"],
                        "status": "error",
                        "fetchedCount": 0,
                        "latencyMs": latency_ms,
                        "consecutiveErrors": prev_errs + 1,
                        "lastCheckedAt": now_iso,
                        "note": f"抓取失败: {exc}",
                    }
                )

        merged, added_clean, deduped_count = merge_signals(existing, raw_incoming)
        added_raw = [item for item in raw_incoming if item.get("id") in {a["id"] for a in added_clean}]
        updated_history = append_history(existing_history, added_raw)
        any_ok = any(r["status"] == "ok" for r in source_reports)
        mode = "llm-enriched" if llm_used else ("auto-rss" if any_ok else "seed")

        status_report = {
            "runId": run_id,
            "lastRunAt": now_iso,
            "scheduleInterval": "每 10 分钟自动巡检 (*/10 * * * *)",
            "mode": mode,
            "executionReady": any_ok or bool(existing),
            "totalSignals": len(merged),
            "addedCount": len(added_clean),
            "dedupedCount": deduped_count,
            "summaryNote": (
                f"本轮企业级巡检完成：新增 {len(added_clean)} 条，去重跳过 {deduped_count} 条，错误 {error_count} 个信源。"
                if any_ok
                else "未执行线上抓取或信源不可达，保持已核验基线不覆盖。"
            ),
            "sources": source_reports,
        }

        if not dry_run:
            if added_clean:
                atomic_write_text(RADAR_PATH, json.dumps(merged, ensure_ascii=False, indent=2) + "\n")
                atomic_write_text(HISTORY_PATH, json.dumps(updated_history, ensure_ascii=False, indent=2) + "\n")
            atomic_write_text(STATUS_PATH, json.dumps(status_report, ensure_ascii=False, indent=2) + "\n")
            atomic_write_text(RSS_PATH, render_rss(merged))
            append_audit_chain(run_id, now_iso, mode, len(added_clean), deduped_count, error_count)

        return status_report
    finally:
        if not dry_run:
            release_lock()


def main() -> None:
    parser = argparse.ArgumentParser(description="AI科级星 (AIKJX) 企业级 10 分钟情报同步引擎")
    parser.add_argument("--dry-run", action="store_true", help="只输出巡检结果，不写入文件")
    parser.add_argument("--offline", action="store_true", help="离线验证模式，不发起网络请求")
    parser.add_argument("--reset-circuit", action="store_true", help="重置连续失败熔断计数器")
    args = parser.parse_args()
    report = run_sync(dry_run=args.dry_run, offline=args.offline, reset_circuit=args.reset_circuit)
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
