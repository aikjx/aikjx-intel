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
