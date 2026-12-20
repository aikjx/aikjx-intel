//! 全维度数据结构定义，严格对齐前端 `src/types/intel.ts` 与 `src/data/*.json` 契约。

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SignalDiff {
    pub before: String,
    pub after: String,
    pub impact_scope: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub migration_command: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RadarSignal {
    pub id: String,
    pub title: String,
    pub summary: String,
    pub severity: String,
    pub domain: String,
    pub project: String,
    pub version: String,
    pub published_at: String,
    pub source_name: String,
    pub source_url: String,
    pub tags: Vec<String>,
    pub confidence: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub fusion_note: Option<String>,
    pub diff: SignalDiff,
    pub action_checklist: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryArchiveItem {
    pub id: String,
    pub date: String,
    pub month: String,
    pub category: String,
    pub title: String,
    pub summary: String,
    pub verification: String,
    pub source_name: String,
    pub source_url: String,
    pub content_hash: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SocialPostItem {
    pub id: String,
    pub platform: String,
    pub title: String,
    pub summary: String,
    pub url: String,
    pub topic: String,
    pub engagement_score: i64,
    pub published_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SocialTopicCluster {
    pub topic: String,
    pub count: usize,
    pub share_pct: usize,
    pub takeaway: String,
    pub keywords: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SocialSourceHealth {
    pub platform: String,
    pub status: String,
    pub fetched_count: usize,
    pub latency_ms: u64,
    pub note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SocialPulseReport {
    pub run_id: String,
    pub generated_at: String,
    pub mode: String,
    pub overall_takeaway: String,
    pub clusters: Vec<SocialTopicCluster>,
    pub posts: Vec<SocialPostItem>,
    pub sources: Vec<SocialSourceHealth>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncSourceStatus {
    pub name: String,
    pub kind: String,
    pub status: String,
    pub fetched_count: usize,
    pub latency_ms: u64,
    pub consecutive_errors: u32,
    pub last_checked_at: String,
    pub note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncStatusReport {
    pub run_id: String,
    pub last_run_at: String,
    pub schedule_interval: String,
    pub mode: String,
    pub execution_ready: bool,
    pub total_signals: usize,
    pub added_count: usize,
    pub deduped_count: usize,
    pub summary_note: String,
    pub sources: Vec<SyncSourceStatus>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AuditLogEntry {
    pub run_id: String,
    pub timestamp: String,
    pub mode: String,
    pub added: usize,
    pub deduped: usize,
    pub errors: usize,
    pub prev_hash: String,
    pub hash: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ComplianceCheckItem {
    pub name: String,
    pub passed: bool,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ComplianceReport {
    pub checked_at: String,
    pub passed: bool,
    pub dataset_sha256: String,
    pub checks: Vec<ComplianceCheckItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CollectorProfileSpec {
    pub id: String,
    pub name_zh: String,
    pub name_en: String,
    pub badge_zh: String,
    pub badge_en: String,
    pub recommended_for_zh: String,
    pub recommended_for_en: String,
    pub llm_enabled: bool,
    pub llm_trigger_policy: String,
    pub max_llm_items_per_run: usize,
    pub expected_tokens_per_run: u64,
    pub estimated_monthly_cost_usd: f64,
    pub refresh_interval_minutes: u64,
    pub collectors: Vec<String>,
    pub dedup_method: String,
    pub ranking_method: String,
    pub summary_method: String,
    pub license_safety: String,
    pub pros_zh: Vec<String>,
    pub pros_en: Vec<String>,
    pub tradeoffs_zh: Vec<String>,
    pub tradeoffs_en: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CollectorProfilesConfig {
    pub schema_version: String,
    pub default_profile: String,
    pub profiles: Vec<CollectorProfileSpec>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SourceAnalyticsItem {
    pub name: String,
    pub kind: String,
    pub status: String,
    pub fetched_count: usize,
    pub latency_ms: u64,
    pub reliability_score: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DistributionItem {
    pub key: String,
    pub count: usize,
    pub share_pct: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlatformAnalyticsItem {
    pub platform: String,
    pub post_count: usize,
    pub avg_engagement: f64,
    pub top_score: i64,
    pub top_title: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KeywordMetric {
    pub term: String,
    pub doc_freq: usize,
    pub weight: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProfileBenchmarkEntry {
    pub profile_id: String,
    pub name_zh: String,
    pub name_en: String,
    pub badge_zh: String,
    pub badge_en: String,
    pub tokens_per_run: u64,
    pub runs_per_day: u64,
    pub monthly_tokens: u64,
    pub estimated_monthly_cost_usd: f64,
    pub estimated_run_latency_sec: f64,
    pub memory_footprint_mb: u32,
    pub noise_filter_pct: f64,
    pub overall_score: u32,
    pub license_safety: String,
    pub is_recommended_default: bool,
    pub verdict_zh: String,
    pub verdict_en: String,
    pub pros_zh: Vec<String>,
    pub pros_en: Vec<String>,
    pub tradeoffs_zh: Vec<String>,
    pub tradeoffs_en: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FunnelMetrics {
    pub raw_candidates: usize,
    pub deduped_filtered: usize,
    pub published_signals: usize,
    pub social_posts: usize,
    pub history_archive: usize,
    pub noise_reduction_pct: f64,
    pub active_sources_ok: usize,
    pub active_sources_total: usize,
    pub avg_source_latency_ms: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AnalyticsReport {
    pub generated_at: String,
    pub active_profile: String,
    pub effective_mode: String,
    pub token_spent_this_run: u64,
    pub llm_calls_this_run: usize,
    pub tokens_saved_vs_full_llm_pct: f64,
    pub funnel: FunnelMetrics,
    pub source_efficiency: Vec<SourceAnalyticsItem>,
    pub domain_distribution: Vec<DistributionItem>,
    pub severity_distribution: Vec<DistributionItem>,
    pub platform_analytics: Vec<PlatformAnalyticsItem>,
    pub top_keywords: Vec<KeywordMetric>,
    pub profile_benchmarks: Vec<ProfileBenchmarkEntry>,
    pub recommendation_zh: String,
    pub recommendation_en: String,
}
