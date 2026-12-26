//! AI科级星 (AIKJX.com) 高性能单二进制 CLI 与 Axum 服务网关。

use std::fs;
use std::net::SocketAddr;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Instant;

use aikjx_core::algo::ac_compliance::{run_compliance_gate, AhoCorasick};
use aikjx_core::algo::bm25::{Bm25Index, IndexedDocument};
use aikjx_core::algo::simhash::{simhash64, SimHashIndex};
use aikjx_core::analytics::{
    build_analytics_report, load_profiles_config, render_analytics_csv,
    render_analytics_markdown, resolve_profile, try_min_token_enrich,
};
use aikjx_core::feed::{build_http_client, render_rss_xml, sync_radar_parallel, sync_social_parallel};
use aikjx_core::model::{
    AnalyticsReport, ComplianceReport, HistoryArchiveItem, RadarSignal, SocialPulseReport,
    SyncStatusReport,
};
use aikjx_core::store::{atomic_write_text, DataStore};
use axum::extract::{Query, State};
use axum::http::StatusCode;
use axum::response::IntoResponse;
use axum::routing::get;
use axum::{Json, Router};
use clap::{Parser, Subcommand};
use serde::Deserialize;
use tower_http::cors::CorsLayer;
use tower_http::services::ServeDir;

#[derive(Parser)]
#[command(name = "aikjx", version, about = "AI科级星 Rust 高性能核心引擎")]
struct Cli {
    #[arg(long, default_value = ".")]
    root: PathBuf,

    #[command(subcommand)]
    command: Commands,
}

#[derive(Subcommand)]
enum Commands {
    /// 并发采集情报与社交热议，SimHash 去重、SQLite(WAL) 落库、生成分析简报并执行合规闸门
    Sync {
        #[arg(long)]
        offline: bool,
        #[arg(long)]
        reset_circuit: bool,
        #[arg(long)]
        profile: Option<String>,
    },
    /// 零 Token 数据分析、多配置方案横向对比与 CSV/Markdown/JSON 导出
    Analyze {
        #[arg(long)]
        profile: Option<String>,
        #[arg(long, default_value = "json")]
        format: String,
        #[arg(long)]
        write: bool,
    },
    /// 使用 Okapi BM25 倒排索引进行亚毫秒级混合检索
    Search {
        query: String,
        #[arg(long, default_value_t = 10)]
        limit: usize,
    },
    /// 运行 Aho-Corasick + 边界隐私 + 许可证合规验证闸门
    Compliance,
    /// 运行 SimHash / BM25 / Aho-Corasick / SQLite WAL 性能压测
    Bench {
        #[arg(long, default_value_t = 10000)]
        docs: usize,
    },
    /// 启动高性能 Axum HTTP 网关（提供 /api/search 与静态前端托管）
    Serve {
        #[arg(long, default_value_t = 8788)]
        port: u16,
    },
}

struct AppState {
    root: PathBuf,
    index: Bm25Index,
}

#[derive(Deserialize)]
struct SearchParams {
    q: String,
    limit: Option<usize>,
}

fn build_search_index(root: &Path) -> anyhow::Result<Bm25Index> {
    let data_dir = root.join("src").join("data");
    let mut docs = Vec::new();

    if let Ok(raw) = fs::read_to_string(data_dir.join("radar.json")) {
        if let Ok(signals) = serde_json::from_str::<Vec<RadarSignal>>(&raw) {
            for s in signals {
                docs.push(IndexedDocument {
                    id: s.id,
                    kind: "radar".into(),
                    title: s.title,
                    summary: s.summary,
                    url: s.source_url,
                    tags: s.tags,
                    boost: if s.severity == "breaking" || s.severity == "security" {
                        20.0
                    } else {
                        5.0
                    },
                });
            }
        }
    }

    if let Ok(raw) = fs::read_to_string(data_dir.join("social-pulse.json")) {
        if let Ok(rep) = serde_json::from_str::<SocialPulseReport>(&raw) {
            for p in rep.posts {
                docs.push(IndexedDocument {
                    id: p.id,
                    kind: format!("social:{}", p.platform),
                    title: p.title,
                    summary: p.summary,
                    url: p.url,
                    tags: vec![p.topic, p.platform],
                    boost: p.engagement_score.max(0) as f64,
                });
            }
        }
    }

    Ok(Bm25Index::build(docs))
}

fn generate_and_persist_analytics(
    root: &Path,
    profile_name: Option<&str>,
    effective_mode_override: Option<&str>,
    token_spent: u64,
    llm_calls: usize,
    write_file: bool,
) -> anyhow::Result<AnalyticsReport> {
    let cfg = load_profiles_config(root);
    let prof = resolve_profile(&cfg, profile_name)?;
    let data_dir = root.join("src").join("data");

    let signals: Vec<RadarSignal> =
        serde_json::from_str(&fs::read_to_string(data_dir.join("radar.json"))?)?;
    let history: Vec<HistoryArchiveItem> =
        serde_json::from_str(&fs::read_to_string(data_dir.join("history-2026-12.json"))?)?;
    let social: SocialPulseReport =
        serde_json::from_str(&fs::read_to_string(data_dir.join("social-pulse.json"))?)?;
    let sync_status: SyncStatusReport =
        serde_json::from_str(&fs::read_to_string(data_dir.join("sync-status.json"))?)?;
    let compliance: ComplianceReport =
        serde_json::from_str(&fs::read_to_string(data_dir.join("compliance-report.json"))?)?;

    let now_iso = chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Secs, true);
    let effective_mode = effective_mode_override.unwrap_or_else(|| {
        if prof.llm_enabled {
            "min-token (simulated without API call)"
        } else {
            "zero-token"
        }
    });

    let report = build_analytics_report(
        &now_iso,
        prof,
        effective_mode,
        token_spent,
        llm_calls,
        &signals,
        &history,
        &social,
        &sync_status,
        &compliance,
        &cfg,
    );

    if write_file {
        atomic_write_text(
            &data_dir.join("analytics-report.json"),
            &(serde_json::to_string_pretty(&report)? + "\n"),
        )?;
    }
    Ok(report)
}

fn run_sync_cmd(
    root: &Path,
    offline: bool,
    reset_circuit: bool,
    profile_name: Option<&str>,
) -> anyhow::Result<()> {
    let cfg = load_profiles_config(root);
    let active_profile = resolve_profile(&cfg, profile_name)?;
    let mut store = DataStore::open(root)?;
    store.hydrate_from_json()?;
    let client = build_http_client()?;

    let now_utc = chrono::Utc::now();
    let now_iso = now_utc.to_rfc3339_opts(chrono::SecondsFormat::Secs, true);
    let run_id = format!("rust-{}", now_utc.format("%Y%m%dT%H%M%SZ"));

    let mut radar_out = sync_radar_parallel(&mut store, &client, offline, reset_circuit)?;
    let (token_spent, llm_calls, effective_mode) = if !offline {
        try_min_token_enrich(
            &client,
            &active_profile.id,
            active_profile.max_llm_items_per_run,
            &mut radar_out.added_signals,
        )
    } else {
        (0, 0, "zero-token (offline)".into())
    };
    if !radar_out.added_signals.is_empty() {
        store.upsert_signals(&radar_out.added_signals)?;
        store.upsert_history(&radar_out.added_history)?;
    }

    let existing_signals = store.load_all_signals(160)?;
    let hist_path = store.data_dir().join("history-2026-12.json");
    let mut existing_history: Vec<HistoryArchiveItem> = if hist_path.exists() {
        serde_json::from_str(&fs::read_to_string(&hist_path)?)?
    } else {
        Vec::new()
    };
    let mut merged_history = radar_out.added_history.clone();
    merged_history.append(&mut existing_history);
    merged_history.truncate(200);

    let social_report = sync_social_parallel(&client, offline);
    let social_ok = social_report.sources.iter().any(|s| s.status == "ok");
    if social_ok {
        store.replace_social_posts(&social_report.posts)?;
    }

    let any_radar_ok = radar_out.statuses.iter().any(|s| s.status == "ok");
    let mode = if any_radar_ok { "auto-rss" } else { "seed" };
    let status = SyncStatusReport {
        run_id: run_id.clone(),
        last_run_at: now_iso.clone(),
        schedule_interval: "每 10 分钟自动巡检 (Rust 并行引擎)".into(),
        mode: mode.into(),
        execution_ready: any_radar_ok || !existing_signals.is_empty(),
        total_signals: existing_signals.len(),
        added_count: radar_out.added_signals.len(),
        deduped_count: radar_out.deduped_count,
        summary_note: if any_radar_ok {
            format!(
                "Rust 并行引擎本轮巡检完成：新增 {} 条，SimHash/URL 去重 {} 条，错误 {} 个信源。",
                radar_out.added_signals.len(),
                radar_out.deduped_count,
                radar_out.error_count
            )
        } else {
            "offline 模式或无可用线上信源，保持 SQLite 与 Git 基线不覆盖。".into()
        },
        sources: radar_out.statuses,
    };

    let rss_xml = render_rss_xml(&existing_signals);
    store.export_snapshots(
        &existing_signals,
        &merged_history,
        social_ok.then_some(&social_report),
        &rss_xml,
    )?;
    store.append_audit_chain(
        &run_id,
        &now_iso,
        mode,
        radar_out.added_signals.len(),
        radar_out.deduped_count,
        radar_out.error_count,
    )?;

    let compliance = run_compliance_gate(root)?;
    store.write_status_and_compliance(&status, &compliance)?;

    let analytics = generate_and_persist_analytics(
        root,
        Some(&active_profile.id),
        Some(&effective_mode),
        token_spent,
        llm_calls,
        true,
    )?;

    let (sig_cnt, hist_cnt, post_cnt) = store.count_stats()?;
    println!(
        "{}",
        serde_json::to_string_pretty(&serde_json::json!({
            "runId": run_id,
            "profile": active_profile.id,
            "effectiveMode": effective_mode,
            "tokenSpent": token_spent,
            "tokensSavedPct": analytics.tokens_saved_vs_full_llm_pct,
            "mode": mode,
            "sqliteCounts": { "signals": sig_cnt, "history": hist_cnt, "socialPosts": post_cnt },
            "added": radar_out.added_signals.len(),
            "deduped": radar_out.deduped_count,
            "compliancePassed": compliance.passed
        }))?
    );

    if !compliance.passed {
        anyhow::bail!("Compliance gate blocked upload!");
    }
    Ok(())
}

fn run_bench_cmd(docs_count: usize) -> anyhow::Result<()> {
    let mut sim_idx = SimHashIndex::new(5);
    let sample_docs: Vec<IndexedDocument> = (0..docs_count)
        .map(|i| IndexedDocument {
            id: format!("doc-{i}"),
            kind: "bench".into(),
            title: format!("Rust SimHash BM25 性能压测文档 #{i} Lean 4 AI Agent vLLM"),
            summary: format!("Distributed SQLite WAL outbox audit chain document {i} physics quantum"),
            url: format!("https://aikjx.com/doc/{i}"),
            tags: vec!["rust".into(), "ai".into()],
            boost: (i % 100) as f64,
        })
        .collect();

    let t_sim = Instant::now();
    for d in &sample_docs {
        let fp = simhash64(&d.title);
        sim_idx.insert(fp, d.id.clone());
    }
    let sim_ms = t_sim.elapsed().as_secs_f64() * 1000.0;

    let t_idx = Instant::now();
    let bm25 = Bm25Index::build(sample_docs.clone());
    let idx_ms = t_idx.elapsed().as_secs_f64() * 1000.0;

    let t_q = Instant::now();
    let mut hits_total = 0;
    for _ in 0..1000 {
        hits_total += bm25.search("Lean 4 AI Agent", 10).len();
    }
    let q_ms = t_q.elapsed().as_secs_f64() * 1000.0;

    let ac = AhoCorasick::new(vec![
        ("API".into(), "sk-".into()),
        ("GH".into(), "ghp_".into()),
        ("KEY".into(), "-----BEGIN PRIVATE KEY-----".into()),
    ]);
    let payload = "Normal tech digest text without leaked tokens. ".repeat(20_000);
    let t_ac = Instant::now();
    let ac_hits = ac.scan_bytes(payload.as_bytes()).len();
    let ac_ms = t_ac.elapsed().as_secs_f64() * 1000.0;

    let mut mem_store = DataStore::open_in_memory(".")?;
    let sigs: Vec<RadarSignal> = (0..1000)
        .map(|i| RadarSignal {
            id: format!("b-{i}"),
            title: format!("Signal {i}"),
            summary: "SQLite WAL batch transaction benchmark".into(),
            severity: "release".into(),
            domain: "systems".into(),
            project: "aikjx".into(),
            version: "v1".into(),
            published_at: "2026-12-16".into(),
            source_name: "Bench".into(),
            source_url: format!("https://aikjx.com/b/{i}"),
            tags: vec![],
            confidence: "verified-primary".into(),
            fusion_note: None,
            diff: aikjx_core::model::SignalDiff {
                before: "a".into(),
                after: "b".into(),
                impact_scope: "c".into(),
                migration_command: None,
            },
            action_checklist: vec![],
        })
        .collect();
    let t_db = Instant::now();
    mem_store.upsert_signals(&sigs)?;
    let db_ms = t_db.elapsed().as_secs_f64() * 1000.0;

    println!(
        "{}",
        serde_json::to_string_pretty(&serde_json::json!({
            "docs": docs_count,
            "simhashIndexMs": (sim_ms * 100.0).round() / 100.0,
            "bm25BuildMs": (idx_ms * 100.0).round() / 100.0,
            "bm25ThousandQueriesMs": (q_ms * 100.0).round() / 100.0,
            "bm25AvgQueryUs": ((q_ms * 1000.0) / 1000.0 * 100.0).round() / 100.0,
            "bm25SampleHits": hits_total,
            "ahoCorasickBytes": payload.len(),
            "ahoCorasickScanMs": (ac_ms * 100.0).round() / 100.0,
            "ahoCorasickHits": ac_hits,
            "sqliteWalBatch1000Ms": (db_ms * 100.0).round() / 100.0,
        }))?
    );
    Ok(())
}

async fn api_health(State(st): State<Arc<AppState>>) -> impl IntoResponse {
    Json(serde_json::json!({
        "status": "ok",
        "engine": "rust-aikjx-core",
        "indexedDocs": st.index.len(),
    }))
}

async fn api_search(
    State(st): State<Arc<AppState>>,
    Query(params): Query<SearchParams>,
) -> impl IntoResponse {
    let t0 = Instant::now();
    let limit = params.limit.unwrap_or(10).min(50);
    let hits = st.index.search(&params.q, limit);
    let took_us = t0.elapsed().as_micros();
    Json(serde_json::json!({
        "query": params.q,
        "tookUs": took_us,
        "count": hits.len(),
        "hits": hits,
    }))
}

async fn api_json_file(st: State<Arc<AppState>>, name: &'static str) -> impl IntoResponse {
    let path = st.root.join("src").join("data").join(name);
    match fs::read_to_string(path) {
        Ok(raw) => match serde_json::from_str::<serde_json::Value>(&raw) {
            Ok(v) => (StatusCode::OK, Json(v)).into_response(),
            Err(e) => (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()).into_response(),
        },
        Err(e) => (StatusCode::NOT_FOUND, e.to_string()).into_response(),
    }
}

async fn run_serve_cmd(root: PathBuf, port: u16) -> anyhow::Result<()> {
    let index = build_search_index(&root)?;
    let state = Arc::new(AppState {
        root: root.clone(),
        index,
    });
    let dist_dir = root.join("dist");

    let app = Router::new()
        .route("/api/health", get(api_health))
        .route("/api/search", get(api_search))
        .route(
            "/api/radar",
            get(|st: State<Arc<AppState>>| async move { api_json_file(st, "radar.json").await }),
        )
        .route(
            "/api/social",
            get(|st: State<Arc<AppState>>| async move { api_json_file(st, "social-pulse.json").await }),
        )
        .route(
            "/api/compliance",
            get(|st: State<Arc<AppState>>| async move {
                api_json_file(st, "compliance-report.json").await
            }),
        )
        .route(
            "/api/analytics",
            get(|st: State<Arc<AppState>>| async move {
                api_json_file(st, "analytics-report.json").await
            }),
        )
        .route(
            "/api/profiles",
            get(|st: State<Arc<AppState>>| async move {
                let path = st.root.join("config").join("collector-profiles.json");
                match fs::read_to_string(path) {
                    Ok(raw) => match serde_json::from_str::<serde_json::Value>(&raw) {
                        Ok(v) => (StatusCode::OK, Json(v)).into_response(),
                        Err(e) => (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()).into_response(),
                    },
                    Err(e) => (StatusCode::NOT_FOUND, e.to_string()).into_response(),
                }
            }),
        )
        .fallback_service(ServeDir::new(dist_dir))
        .layer(CorsLayer::permissive())
        .with_state(state);

    let addr = SocketAddr::from(([127, 0, 0, 1], port));
    let listener = tokio::net::TcpListener::bind(addr).await?;
    println!("AIKJX Rust Axum Gateway listening on http://{}", listener.local_addr()?);
    axum::serve(listener, app).await?;
    Ok(())
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let cli = Cli::parse();
    let root = fs::canonicalize(&cli.root)?;

    match cli.command {
        Commands::Sync {
            offline,
            reset_circuit,
            profile,
        } => run_sync_cmd(&root, offline, reset_circuit, profile.as_deref())?,
        Commands::Analyze {
            profile,
            format,
            write,
        } => {
            let rep = generate_and_persist_analytics(&root, profile.as_deref(), None, 0, 0, write)?;
            match format.as_str() {
                "markdown" | "md" => println!("{}", render_analytics_markdown(&rep)),
                "csv" => print!("{}", render_analytics_csv(&rep)),
                _ => println!("{}", serde_json::to_string_pretty(&rep)?),
            }
        }
        Commands::Search { query, limit } => {
            let t0 = Instant::now();
            let index = build_search_index(&root)?;
            let hits = index.search(&query, limit);
            println!(
                "{}",
                serde_json::to_string_pretty(&serde_json::json!({
                    "query": query,
                    "tookUs": t0.elapsed().as_micros(),
                    "hits": hits
                }))?
            );
        }
        Commands::Compliance => {
            let rep = run_compliance_gate(&root)?;
            let store = DataStore::open(&root)?;
            let status_path = store.data_dir().join("sync-status.json");
            let status: SyncStatusReport = serde_json::from_str(&fs::read_to_string(status_path)?)?;
            store.write_status_and_compliance(&status, &rep)?;
            println!("{}", serde_json::to_string_pretty(&rep)?);
            if !rep.passed {
                std::process::exit(1);
            }
        }
        Commands::Bench { docs } => run_bench_cmd(docs)?,
        Commands::Serve { port } => run_serve_cmd(root, port).await?,
    }
    Ok(())
}
