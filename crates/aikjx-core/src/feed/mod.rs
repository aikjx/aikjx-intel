//! 并发信息采集引擎（Rayon 并行拉取 + XML/JSON 解析 + 熔断隔离 + SimHash 近重去重）。

use std::collections::HashSet;
use std::time::{Duration, Instant};

use rayon::prelude::*;
use reqwest::blocking::Client;

use crate::algo::clustering::{classify_topic, cluster_posts};
use crate::algo::simhash::simhash64;
use crate::model::{
    HistoryArchiveItem, RadarSignal, SignalDiff, SocialPostItem, SocialPulseReport,
    SocialSourceHealth, SyncSourceStatus,
};
use crate::store::{content_hash, DataStore};

#[derive(Debug, Clone)]
pub struct FeedSourceSpec {
    pub name: &'static str,
    pub kind: &'static str,
    pub domain: &'static str,
    pub history_category: &'static str,
    pub project: &'static str,
    pub url: &'static str,
}

pub const RADAR_SOURCES: &[FeedSourceSpec] = &[
    FeedSourceSpec {
        name: "vLLM Releases",
        kind: "github-releases",
        domain: "ai-infra",
        history_category: "AI",
        project: "vllm-project/vllm",
        url: "https://github.com/vllm-project/vllm/releases.atom",
    },
    FeedSourceSpec {
        name: "Lean 4 Releases",
        kind: "github-releases",
        domain: "math-physics",
        history_category: "数学",
        project: "leanprover/lean4",
        url: "https://github.com/leanprover/lean4/releases.atom",
    },
    FeedSourceSpec {
        name: "uv Releases",
        kind: "github-releases",
        domain: "open-source",
        history_category: "科技",
        project: "astral-sh/uv",
        url: "https://github.com/astral-sh/uv/releases.atom",
    },
    FeedSourceSpec {
        name: "Tailwind CSS Releases",
        kind: "github-releases",
        domain: "frontend",
        history_category: "科技",
        project: "tailwindlabs/tailwindcss",
        url: "https://github.com/tailwindlabs/tailwindcss/releases.atom",
    },
    FeedSourceSpec {
        name: "arXiv cs.AI",
        kind: "arxiv-rss",
        domain: "ai-infra",
        history_category: "AI",
        project: "arXiv cs.AI",
        url: "https://rss.arxiv.org/rss/cs.AI",
    },
    FeedSourceSpec {
        name: "arXiv math.GM",
        kind: "arxiv-rss",
        domain: "math-physics",
        history_category: "数学",
        project: "arXiv Math",
        url: "https://rss.arxiv.org/rss/math.GM",
    },
    FeedSourceSpec {
        name: "arXiv physics.gen-ph",
        kind: "physics-rss",
        domain: "math-physics",
        history_category: "物理",
        project: "arXiv Physics",
        url: "https://rss.arxiv.org/rss/physics.gen-ph",
    },
    FeedSourceSpec {
        name: "Physics World",
        kind: "physics-rss",
        domain: "math-physics",
        history_category: "物理",
        project: "Physics World",
        url: "https://physicsworld.com/feed/",
    },
    FeedSourceSpec {
        name: "arXiv cs.RO (World Models & Robotics)",
        kind: "arxiv-rss",
        domain: "world-model",
        history_category: "世界模型",
        project: "arXiv Robotics",
        url: "https://rss.arxiv.org/rss/cs.RO",
    },
    FeedSourceSpec {
        name: "arXiv cs.AR (Hardware Architecture)",
        kind: "arxiv-rss",
        domain: "hardware",
        history_category: "硬件",
        project: "arXiv Hardware",
        url: "https://rss.arxiv.org/rss/cs.AR",
    },
];

pub fn build_http_client() -> anyhow::Result<Client> {
    let mut builder = Client::builder()
        .timeout(Duration::from_secs(12))
        .user_agent("AIKJX-Rust-Enterprise-Engine/0.2 (+https://aikjx.com)");
    if let Ok(proxy_url) = std::env::var("AIKJX_HTTP_PROXY")
        .or_else(|_| std::env::var("HTTPS_PROXY"))
        .or_else(|_| std::env::var("HTTP_PROXY"))
    {
        if !proxy_url.trim().is_empty() {
            builder = builder.proxy(reqwest::Proxy::all(proxy_url.trim())?);
        }
    }
    Ok(builder.build()?)
}

pub fn strip_html_tags(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut in_tag = false;
    for ch in input.chars() {
        match ch {
            '<' => {
                in_tag = true;
                out.push(' ');
            }
            '>' => in_tag = false,
            _ if !in_tag => out.push(ch),
            _ => {}
        }
    }
    let decoded = out
        .replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
        .replace("&nbsp;", " ");
    decoded.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn extract_tag(block: &str, tag: &str) -> String {
    let open = format!("<{tag}");
    let close = format!("</{tag}>");
    let Some(start_open) = block.find(&open) else {
        return String::new();
    };
    let Some(gt_rel) = block[start_open..].find('>') else {
        return String::new();
    };
    let content_start = start_open + gt_rel + 1;
    let Some(end_rel) = block[content_start..].find(&close) else {
        return String::new();
    };
    let raw = &block[content_start..content_start + end_rel];
    raw.trim()
        .trim_start_matches("<![CDATA[")
        .trim_end_matches("]]>")
        .trim()
        .to_string()
}

fn extract_atom_link(block: &str) -> String {
    let mut pos = 0;
    while let Some(rel) = block[pos..].find("<link") {
        let abs = pos + rel;
        let Some(end_rel) = block[abs..].find('>') else {
            break;
        };
        let tag_str = &block[abs..abs + end_rel + 1];
        if let Some(href_pos) = tag_str.find("href=\"") {
            let v_start = href_pos + 6;
            if let Some(v_end) = tag_str[v_start..].find('"') {
                return tag_str[v_start..v_start + v_end].to_string();
            }
        }
        pos = abs + end_rel + 1;
    }
    extract_tag(block, "link")
}

fn classify_severity(title: &str, summary: &str, kind: &str) -> &'static str {
    let hay = format!("{title} {summary}").to_ascii_lowercase();
    if ["cve-", "security", "vulnerability", "xss", "rce", "漏洞"]
        .iter()
        .any(|k| hay.contains(k))
    {
        return "security";
    }
    if ["breaking", "deprecated", "removed", "incompatible", "migration", "破坏性"]
        .iter()
        .any(|k| hay.contains(k))
    {
        return "breaking";
    }
    if ["pricing", "price", "billing", "discount", "quota", "调价"]
        .iter()
        .any(|k| hay.contains(k))
    {
        return "pricing";
    }
    if kind.contains("rss") {
        return "paper";
    }
    "release"
}

pub fn parse_feed_items(
    xml: &str,
    src: &FeedSourceSpec,
    limit: usize,
) -> Vec<(RadarSignal, HistoryArchiveItem)> {
    let mut results = Vec::new();
    let today = chrono::Utc::now().format("%Y-%m-%d").to_string();

    // Atom <entry>...</entry>
    let mut chunks: Vec<&str> = Vec::new();
    let mut cursor = 0;
    while let Some(s) = xml[cursor..].find("<entry") {
        let abs_s = cursor + s;
        let Some(e_rel) = xml[abs_s..].find("</entry>") else {
            break;
        };
        chunks.push(&xml[abs_s..abs_s + e_rel + 8]);
        cursor = abs_s + e_rel + 8;
        if chunks.len() >= limit {
            break;
        }
    }

    let is_atom = !chunks.is_empty();
    if !is_atom {
        cursor = 0;
        while let Some(s) = xml[cursor..].find("<item") {
            let abs_s = cursor + s;
            let Some(e_rel) = xml[abs_s..].find("</item>") else {
                break;
            };
            chunks.push(&xml[abs_s..abs_s + e_rel + 7]);
            cursor = abs_s + e_rel + 7;
            if chunks.len() >= limit {
                break;
            }
        }
    }

    for chunk in chunks {
        let title = strip_html_tags(&extract_tag(chunk, "title"));
        let link = if is_atom {
            extract_atom_link(chunk)
        } else {
            strip_html_tags(&extract_tag(chunk, "link"))
        };
        if title.is_empty() || !link.starts_with("https://") {
            continue;
        }
        let body_raw = if is_atom {
            extract_tag(chunk, "content")
        } else {
            extract_tag(chunk, "description")
        };
        let summary_clean: String = strip_html_tags(&body_raw).chars().take(240).collect();
        let summary = if summary_clean.is_empty() {
            format!("来自 {} 的一手更新，请点击来源查看完整说明。", src.name)
        } else {
            summary_clean
        };
        let pub_raw = if is_atom {
            extract_tag(chunk, "updated")
        } else {
            extract_tag(chunk, "pubDate")
        };
        let published_at = if pub_raw.len() >= 10 && pub_raw.as_bytes()[4] == b'-' {
            pub_raw[..10].to_string()
        } else if let Ok(parsed) = chrono::DateTime::parse_from_rfc2822(&pub_raw) {
            parsed.format("%Y-%m-%d").to_string()
        } else {
            today.clone()
        };

        let fp_hex = content_hash(&link, &title);
        let severity = classify_severity(&title, &summary, src.kind).to_string();
        let version = if src.kind == "github-releases" {
            title.split_whitespace().next().unwrap_or("Latest").chars().take(24).collect()
        } else {
            "Latest".to_string()
        };

        let sig = RadarSignal {
            id: format!("auto-{fp_hex}"),
            title: format!("[{}] {}", src.project, title),
            summary: summary.clone(),
            severity,
            domain: src.domain.to_string(),
            project: src.project.to_string(),
            version,
            published_at: published_at.clone(),
            source_name: src.name.to_string(),
            source_url: link.clone(),
            tags: vec![
                src.project.to_string(),
                src.history_category.to_string(),
                src.kind.to_string(),
            ],
            confidence: "verified-primary".to_string(),
            fusion_note: Some(format!(
                "Rust 引擎自动归档至『{}』频道并通过 SimHash + SHA-256 双重去重。",
                src.history_category
            )),
            diff: SignalDiff {
                before: "上一轮已归档基线（见历史时间线或上游 Release）".to_string(),
                after: summary.clone(),
                impact_scope: format!("关注 {} 的技术与科研用户", src.project),
                migration_command: None,
            },
            action_checklist: vec![
                "点击一手信源核对完整原文、数学推导或变更日志".to_string(),
                "在测试环境验证后再同步到生产依赖".to_string(),
            ],
        };

        let hist = HistoryArchiveItem {
            id: format!("hist-{fp_hex}"),
            date: published_at.clone(),
            month: published_at.chars().take(7).collect(),
            category: src.history_category.to_string(),
            title: sig.title.clone(),
            summary,
            verification: "verified-primary".to_string(),
            source_name: src.name.to_string(),
            source_url: link,
            content_hash: fp_hex,
        };
        results.push((sig, hist));
    }

    results
}

pub struct RadarSyncOutcome {
    pub statuses: Vec<SyncSourceStatus>,
    pub added_signals: Vec<RadarSignal>,
    pub added_history: Vec<HistoryArchiveItem>,
    pub deduped_count: usize,
    pub error_count: usize,
}

type SourceFetchOutcome<'a> = (
    &'a FeedSourceSpec,
    SyncSourceStatus,
    Vec<(RadarSignal, HistoryArchiveItem)>,
);

pub fn sync_radar_parallel(
    store: &mut DataStore,
    client: &Client,
    offline: bool,
    reset_circuit: bool,
) -> anyhow::Result<RadarSyncOutcome> {
    let now_iso = chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Secs, true);
    let prev_errors = store.load_circuit_errors()?;
    let (mut sim_index, mut seen_urls) = store.load_simhash_index()?;

    let per_source: Vec<SourceFetchOutcome<'_>> = RADAR_SOURCES
        .par_iter()
        .map(|src| {
            let errs = if reset_circuit {
                0
            } else {
                prev_errors.get(src.name).copied().unwrap_or(0)
            };

            if offline {
                return (
                    src,
                    SyncSourceStatus {
                        name: src.name.to_string(),
                        kind: src.kind.to_string(),
                        status: "skipped".to_string(),
                        fetched_count: 0,
                        latency_ms: 0,
                        consecutive_errors: errs,
                        last_checked_at: now_iso.clone(),
                        note: "offline 模式跳过网络抓取".to_string(),
                    },
                    Vec::new(),
                );
            }

            if errs >= 3 {
                return (
                    src,
                    SyncSourceStatus {
                        name: src.name.to_string(),
                        kind: src.kind.to_string(),
                        status: "circuit-open".to_string(),
                        fetched_count: 0,
                        latency_ms: 0,
                        consecutive_errors: errs,
                        last_checked_at: now_iso.clone(),
                        note: format!("连续失败 {errs} 次已熔断（可加 --reset-circuit 重置）"),
                    },
                    Vec::new(),
                );
            }

            let t0 = Instant::now();
            match client.get(src.url).send().and_then(|r| r.error_for_status()) {
                Ok(resp) => match resp.text() {
                    Ok(xml) => {
                        let ms = t0.elapsed().as_millis() as u64;
                        let parsed = parse_feed_items(&xml, src, 2);
                        let count = parsed.len();
                        (
                            src,
                            SyncSourceStatus {
                                name: src.name.to_string(),
                                kind: src.kind.to_string(),
                                status: "ok".to_string(),
                                fetched_count: count,
                                latency_ms: ms,
                                consecutive_errors: 0,
                                last_checked_at: now_iso.clone(),
                                note: format!("Rust 并发抓取成功（{ms}ms）"),
                            },
                            parsed,
                        )
                    }
                    Err(e) => {
                        let ms = t0.elapsed().as_millis() as u64;
                        (
                            src,
                            SyncSourceStatus {
                                name: src.name.to_string(),
                                kind: src.kind.to_string(),
                                status: "error".to_string(),
                                fetched_count: 0,
                                latency_ms: ms,
                                consecutive_errors: errs + 1,
                                last_checked_at: now_iso.clone(),
                                note: format!("读取响应失败: {e}"),
                            },
                            Vec::new(),
                        )
                    }
                },
                Err(e) => {
                    let ms = t0.elapsed().as_millis() as u64;
                    (
                        src,
                        SyncSourceStatus {
                            name: src.name.to_string(),
                            kind: src.kind.to_string(),
                            status: "error".to_string(),
                            fetched_count: 0,
                            latency_ms: ms,
                            consecutive_errors: errs + 1,
                            last_checked_at: now_iso.clone(),
                            note: format!("抓取失败: {e}"),
                        },
                        Vec::new(),
                    )
                }
            }
        })
        .collect();

    let mut statuses = Vec::with_capacity(per_source.len());
    let mut added_signals = Vec::new();
    let mut added_history = Vec::new();
    let mut deduped_count = 0usize;
    let mut error_count = 0usize;

    for (src, st, items) in per_source {
        if st.status == "error" {
            error_count += 1;
        }
        store.update_circuit_breaker(
            src.name,
            st.consecutive_errors,
            &st.status,
            st.latency_ms,
            &st.last_checked_at,
        )?;
        statuses.push(st);

        for (sig, hist) in items {
            if seen_urls.contains(&sig.source_url) {
                deduped_count += 1;
                continue;
            }
            let fp = simhash64(&format!("{} {}", sig.title, sig.summary));
            if sim_index.find_near_duplicate(fp).is_some() {
                deduped_count += 1;
                continue;
            }
            seen_urls.insert(sig.source_url.clone());
            sim_index.insert(fp, sig.id.clone());
            added_signals.push(sig);
            added_history.push(hist);
        }
    }

    Ok(RadarSyncOutcome {
        statuses,
        added_signals,
        added_history,
        deduped_count,
        error_count,
    })
}

pub fn sync_social_parallel(client: &Client, offline: bool) -> SocialPulseReport {
    let now_utc = chrono::Utc::now();
    let now_iso = now_utc.to_rfc3339_opts(chrono::SecondsFormat::Secs, true);
    let run_id = format!("social-{}", now_utc.format("%Y%m%dT%H%M%SZ"));
    let today = now_utc.format("%Y-%m-%d").to_string();

    if offline {
        let platforms = ["Hacker News", "HuggingFace", "Lobsters", "V2EX", "Mastodon"];
        return SocialPulseReport {
            run_id,
            generated_at: now_iso,
            mode: "seed".to_string(),
            overall_takeaway: "offline 模式跳过社交网络抓取，保留既有本地快照。".to_string(),
            clusters: Vec::new(),
            posts: Vec::new(),
            sources: platforms
                .into_iter()
                .map(|p| SocialSourceHealth {
                    platform: p.to_string(),
                    status: "skipped".to_string(),
                    fetched_count: 0,
                    latency_ms: 0,
                    note: "offline 模式跳过".to_string(),
                })
                .collect(),
        };
    }

    let targets: Vec<(&str, &str)> = vec![
        ("Hacker News", "https://hn.algolia.com/api/v1/search?tags=front_page"),
        ("HuggingFace", "https://huggingface.co/api/daily_papers"),
        ("Lobsters", "https://lobste.rs/hottest.json"),
        ("V2EX", "https://www.v2ex.com/api/topics/hot.json"),
        ("Mastodon", "https://mastodon.social/api/v1/trends/statuses"),
    ];

    let results: Vec<(SocialSourceHealth, Vec<SocialPostItem>)> = targets
        .par_iter()
        .map(|&(platform, url)| {
            let t0 = Instant::now();
            match client.get(url).send().and_then(|r| r.error_for_status()) {
                Ok(resp) => match resp.json::<serde_json::Value>() {
                    Ok(val) => {
                        let ms = t0.elapsed().as_millis() as u64;
                        let posts = parse_social_json(platform, &val, &today);
                        let count = posts.len();
                        (
                            SocialSourceHealth {
                                platform: platform.to_string(),
                                status: "ok".to_string(),
                                fetched_count: count,
                                latency_ms: ms,
                                note: format!("Rust 合规公开接口并发抓取成功（{ms}ms）"),
                            },
                            posts,
                        )
                    }
                    Err(e) => {
                        let ms = t0.elapsed().as_millis() as u64;
                        (
                            SocialSourceHealth {
                                platform: platform.to_string(),
                                status: "error".to_string(),
                                fetched_count: 0,
                                latency_ms: ms,
                                note: format!("JSON 解析失败: {e}"),
                            },
                            Vec::new(),
                        )
                    }
                },
                Err(e) => {
                    let ms = t0.elapsed().as_millis() as u64;
                    (
                        SocialSourceHealth {
                            platform: platform.to_string(),
                            status: "error".to_string(),
                            fetched_count: 0,
                            latency_ms: ms,
                            note: format!("抓取异常已隔离: {e}"),
                        },
                        Vec::new(),
                    )
                }
            }
        })
        .collect();

    let mut sources = Vec::new();
    let mut all_posts = Vec::new();
    let mut seen_urls = HashSet::new();

    for (health, posts) in results {
        sources.push(health);
        for p in posts {
            if seen_urls.insert(p.url.clone()) {
                all_posts.push(p);
            }
        }
    }

    all_posts.sort_by_key(|b| std::cmp::Reverse(b.engagement_score));
    all_posts.truncate(28);
    let (clusters, overall_takeaway) = cluster_posts(&all_posts);
    let any_ok = sources.iter().any(|s| s.status == "ok");

    SocialPulseReport {
        run_id,
        generated_at: now_iso,
        mode: if any_ok { "auto-social".to_string() } else { "seed".to_string() },
        overall_takeaway,
        clusters,
        posts: all_posts,
        sources,
    }
}

fn parse_social_json(platform: &str, val: &serde_json::Value, today: &str) -> Vec<SocialPostItem> {
    let mut out = Vec::new();
    match platform {
        "Hacker News" => {
            if let Some(hits) = val.get("hits").and_then(|v| v.as_array()) {
                for h in hits.iter().take(8) {
                    let title = h.get("title").and_then(|v| v.as_str()).unwrap_or("").trim();
                    let oid = h.get("objectID").and_then(|v| v.as_str()).unwrap_or("");
                    let url = h
                        .get("url")
                        .and_then(|v| v.as_str())
                        .filter(|s| !s.is_empty())
                        .map(String::from)
                        .unwrap_or_else(|| format!("https://news.ycombinator.com/item?id={oid}"));
                    if title.is_empty() || !url.starts_with("https://") {
                        continue;
                    }
                    let pts = h.get("points").and_then(|v| v.as_i64()).unwrap_or(0);
                    let cmts = h.get("num_comments").and_then(|v| v.as_i64()).unwrap_or(0);
                    let pub_d = h
                        .get("created_at")
                        .and_then(|v| v.as_str())
                        .and_then(|s| s.get(..10))
                        .unwrap_or(today)
                        .to_string();
                    out.push(SocialPostItem {
                        id: format!("hn-{oid}"),
                        platform: "Hacker News".into(),
                        title: title.into(),
                        summary: format!("HN 首页热议（{pts} 赞 / {cmts} 条评论），聚焦一线工程与 AI 实战。"),
                        url,
                        topic: classify_topic(title).into(),
                        engagement_score: pts + cmts * 2,
                        published_at: pub_d,
                    });
                }
            }
        }
        "HuggingFace" => {
            if let Some(arr) = val.as_array() {
                for item in arr.iter().take(6) {
                    let paper = item.get("paper").unwrap_or(item);
                    let pid = paper.get("id").and_then(|v| v.as_str()).unwrap_or("");
                    let title = paper.get("title").and_then(|v| v.as_str()).unwrap_or("").trim();
                    if title.is_empty() || pid.is_empty() {
                        continue;
                    }
                    let upvotes = paper.get("upvotes").and_then(|v| v.as_i64()).unwrap_or(0);
                    let summary: String = strip_html_tags(
                        paper.get("summary").and_then(|v| v.as_str()).unwrap_or(""),
                    )
                    .chars()
                    .take(180)
                    .collect();
                    let pub_d = item
                        .get("publishedAt")
                        .and_then(|v| v.as_str())
                        .and_then(|s| s.get(..10))
                        .unwrap_or(today)
                        .to_string();
                    out.push(SocialPostItem {
                        id: format!("hf-{pid}"),
                        platform: "HuggingFace".into(),
                        title: title.into(),
                        summary: if summary.is_empty() {
                            "Hugging Face Daily Papers 社区高赞论文。".into()
                        } else {
                            summary.clone()
                        },
                        url: format!("https://huggingface.co/papers/{pid}"),
                        topic: classify_topic(&format!("{title} {summary}")).into(),
                        engagement_score: upvotes * 5,
                        published_at: pub_d,
                    });
                }
            }
        }
        "Lobsters" => {
            if let Some(arr) = val.as_array() {
                for item in arr.iter().take(5) {
                    let title = item.get("title").and_then(|v| v.as_str()).unwrap_or("").trim();
                    let url = item
                        .get("url")
                        .and_then(|v| v.as_str())
                        .filter(|s| !s.is_empty())
                        .or_else(|| item.get("short_id_url").and_then(|v| v.as_str()))
                        .unwrap_or("");
                    if title.is_empty() || !url.starts_with("https://") {
                        continue;
                    }
                    let sid = item.get("short_id").and_then(|v| v.as_str()).unwrap_or("");
                    let score = item.get("score").and_then(|v| v.as_i64()).unwrap_or(0);
                    let cmts = item.get("comment_count").and_then(|v| v.as_i64()).unwrap_or(0);
                    let tags: Vec<&str> = item
                        .get("tags")
                        .and_then(|v| v.as_array())
                        .map(|a| a.iter().filter_map(|x| x.as_str()).collect())
                        .unwrap_or_default();
                    let tag_str = tags.join(", ");
                    out.push(SocialPostItem {
                        id: format!("lob-{sid}"),
                        platform: "Lobsters".into(),
                        title: title.into(),
                        summary: format!("Lobsters 硬核系统社区讨论（标签: {tag_str}，{score} 分 / {cmts} 评论）。"),
                        url: url.into(),
                        topic: classify_topic(&format!("{title} {tag_str}")).into(),
                        engagement_score: score * 3 + cmts * 2,
                        published_at: item
                            .get("created_at")
                            .and_then(|v| v.as_str())
                            .and_then(|s| s.get(..10))
                            .unwrap_or(today)
                            .to_string(),
                    });
                }
            }
        }
        "V2EX" => {
            if let Some(arr) = val.as_array() {
                for item in arr.iter().take(6) {
                    let title = item.get("title").and_then(|v| v.as_str()).unwrap_or("").trim();
                    let url = item.get("url").and_then(|v| v.as_str()).unwrap_or("");
                    if title.is_empty() || !url.starts_with("https://") {
                        continue;
                    }
                    let id = item.get("id").and_then(|v| v.as_i64()).unwrap_or(0);
                    let replies = item.get("replies").and_then(|v| v.as_i64()).unwrap_or(0);
                    let node = item
                        .get("node")
                        .and_then(|n| n.get("title"))
                        .and_then(|v| v.as_str())
                        .unwrap_or("综合");
                    let content: String = strip_html_tags(
                        item.get("content").and_then(|v| v.as_str()).unwrap_or(""),
                    )
                    .chars()
                    .take(150)
                    .collect();
                    out.push(SocialPostItem {
                        id: format!("v2-{id}"),
                        platform: "V2EX".into(),
                        title: title.into(),
                        summary: if content.is_empty() {
                            format!("V2EX「{node}」节点热门讨论（{replies} 条回复）。")
                        } else {
                            content.clone()
                        },
                        url: url.into(),
                        topic: classify_topic(&format!("{title} {node} {content}")).into(),
                        engagement_score: replies * 2,
                        published_at: today.into(),
                    });
                }
            }
        }
        "Mastodon" => {
            if let Some(arr) = val.as_array() {
                for item in arr.iter().take(4) {
                    let url = item.get("url").and_then(|v| v.as_str()).unwrap_or("");
                    let text = strip_html_tags(
                        item.get("content").and_then(|v| v.as_str()).unwrap_or(""),
                    );
                    if text.is_empty() || !url.starts_with("https://") {
                        continue;
                    }
                    let id = item.get("id").and_then(|v| v.as_str()).unwrap_or("");
                    let favs = item.get("favourites_count").and_then(|v| v.as_i64()).unwrap_or(0);
                    let reblogs = item.get("reblogs_count").and_then(|v| v.as_i64()).unwrap_or(0);
                    let title: String = text.chars().take(88).collect();
                    let summary: String = text.chars().take(200).collect();
                    out.push(SocialPostItem {
                        id: format!("masto-{id}"),
                        platform: "Mastodon".into(),
                        title,
                        summary,
                        url: url.into(),
                        topic: classify_topic(&text).into(),
                        engagement_score: favs + reblogs * 2,
                        published_at: item
                            .get("created_at")
                            .and_then(|v| v.as_str())
                            .and_then(|s| s.get(..10))
                            .unwrap_or(today)
                            .to_string(),
                    });
                }
            }
        }
        _ => {}
    }
    out
}

pub fn render_rss_xml(signals: &[RadarSignal]) -> String {
    let now_rfc = chrono::Utc::now().to_rfc2822();
    let mut items = String::new();
    for sig in signals.iter().take(30) {
        items.push_str(&format!(
            "    <item>\n      <title>{}</title>\n      <link>{}</link>\n      <guid isPermaLink=\"false\">{}</guid>\n      <description>{}</description>\n    </item>\n",
            xml_escape(&sig.title),
            xml_escape(&sig.source_url),
            xml_escape(&sig.id),
            xml_escape(&sig.summary),
        ));
    }
    format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<rss version=\"2.0\">\n  <channel>\n    <title>AI科级星 (AIKJX.com) · Rust 高性能全域情报网</title>\n    <link>https://aikjx.com</link>\n    <description>每 10 分钟企业级自动搜集、SimHash 去重与可审计情报雷达</description>\n    <lastBuildDate>{now_rfc}</lastBuildDate>\n{items}  </channel>\n</rss>\n"
    )
}

fn xml_escape(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parse_rss_rfc822_pubdate_uses_real_date() {
        let src = FeedSourceSpec {
            name: "Physics World",
            kind: "physics-rss",
            domain: "math-physics",
            history_category: "物理",
            project: "Physics World",
            url: "https://physicsworld.com/feed/",
        };
        let xml = r#"<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><item>
  <title>Quantum fluid spacetime</title>
  <link>https://physicsworld.com/a/quantum-fluid-spacetime/</link>
  <pubDate>Thu, 17 Dec 2026 10:00:00 +0000</pubDate>
  <description>Could spacetime behave like a quantum fluid?</description>
</item></channel></rss>"#;
        let parsed = parse_feed_items(xml, &src, 5);
        assert_eq!(parsed.len(), 1);
        assert_eq!(parsed[0].0.published_at, "2026-12-17");
        assert_eq!(parsed[0].1.date, "2026-12-17");
    }
}
