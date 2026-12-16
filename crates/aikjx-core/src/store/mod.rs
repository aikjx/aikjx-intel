//! 企业级 SQLite(WAL) 数据管理：事务批量落库、SimHash 近重索引、熔断状态账本与原子快照导出。

use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};

use rusqlite::{params, Connection};
use sha2::{Digest, Sha256};

use crate::algo::simhash::{simhash64, SimHashIndex};
use crate::model::{
    AuditLogEntry, ComplianceReport, HistoryArchiveItem, RadarSignal, SocialPostItem,
    SocialPulseReport, SyncStatusReport,
};

pub struct DataStore {
    root: PathBuf,
    conn: Connection,
}

impl DataStore {
    pub fn open(root: impl AsRef<Path>) -> anyhow::Result<Self> {
        let root = root.as_ref().to_path_buf();
        let db_dir = root.join("data");
        fs::create_dir_all(&db_dir)?;
        let db_path = db_dir.join("aikjx-intel.db");
        let conn = Connection::open(db_path)?;
        Self::init_pragmas_and_schema(&conn)?;
        Ok(Self { root, conn })
    }

    pub fn open_in_memory(root: impl AsRef<Path>) -> anyhow::Result<Self> {
        let conn = Connection::open_in_memory()?;
        Self::init_pragmas_and_schema(&conn)?;
        Ok(Self {
            root: root.as_ref().to_path_buf(),
            conn,
        })
    }

    fn init_pragmas_and_schema(conn: &Connection) -> anyhow::Result<()> {
        conn.execute_batch(
            "
            PRAGMA journal_mode = WAL;
            PRAGMA synchronous = NORMAL;
            PRAGMA temp_store = MEMORY;
            PRAGMA foreign_keys = ON;
            PRAGMA cache_size = -16000;

            CREATE TABLE IF NOT EXISTS signals (
                id TEXT PRIMARY KEY,
                source_url TEXT NOT NULL UNIQUE,
                content_hash TEXT NOT NULL,
                simhash INTEGER NOT NULL,
                severity TEXT NOT NULL,
                domain TEXT NOT NULL,
                project TEXT NOT NULL,
                published_at TEXT NOT NULL,
                payload_json TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_signals_pub ON signals(published_at DESC);
            CREATE INDEX IF NOT EXISTS idx_signals_simhash ON signals(simhash);

            CREATE TABLE IF NOT EXISTS history_archive (
                id TEXT PRIMARY KEY,
                month TEXT NOT NULL,
                category TEXT NOT NULL,
                date TEXT NOT NULL,
                content_hash TEXT NOT NULL UNIQUE,
                source_url TEXT NOT NULL,
                payload_json TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_history_date ON history_archive(date DESC);

            CREATE TABLE IF NOT EXISTS social_posts (
                id TEXT PRIMARY KEY,
                platform TEXT NOT NULL,
                topic TEXT NOT NULL,
                engagement_score INTEGER NOT NULL,
                simhash INTEGER NOT NULL,
                url TEXT NOT NULL,
                payload_json TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS circuit_breaker (
                source_name TEXT PRIMARY KEY,
                consecutive_errors INTEGER NOT NULL,
                last_status TEXT NOT NULL,
                last_latency_ms INTEGER NOT NULL,
                last_checked_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS audit_chain (
                seq INTEGER PRIMARY KEY AUTOINCREMENT,
                run_id TEXT NOT NULL,
                timestamp TEXT NOT NULL,
                mode TEXT NOT NULL,
                added INTEGER NOT NULL,
                deduped INTEGER NOT NULL,
                errors INTEGER NOT NULL,
                prev_hash TEXT NOT NULL,
                hash TEXT NOT NULL
            );
            ",
        )?;
        Ok(())
    }

    pub fn data_dir(&self) -> PathBuf {
        self.root.join("src").join("data")
    }

    /// 从现有 JSON 快照水合 SQLite，确保与 Git 历史完全一致。
    pub fn hydrate_from_json(&mut self) -> anyhow::Result<()> {
        let radar_path = self.data_dir().join("radar.json");
        if radar_path.exists() {
            let signals: Vec<RadarSignal> = serde_json::from_str(&fs::read_to_string(&radar_path)?)?;
            self.upsert_signals(&signals)?;
        }
        let hist_path = self.data_dir().join("history-2026-12.json");
        if hist_path.exists() {
            let items: Vec<HistoryArchiveItem> = serde_json::from_str(&fs::read_to_string(&hist_path)?)?;
            self.upsert_history(&items)?;
        }
        let social_path = self.data_dir().join("social-pulse.json");
        if social_path.exists() {
            let report: SocialPulseReport = serde_json::from_str(&fs::read_to_string(&social_path)?)?;
            self.replace_social_posts(&report.posts)?;
        }
        Ok(())
    }

    pub fn upsert_signals(&mut self, signals: &[RadarSignal]) -> anyhow::Result<usize> {
        let tx = self.conn.transaction()?;
        let mut inserted = 0usize;
        {
            let mut stmt = tx.prepare(
                "INSERT OR IGNORE INTO signals
                (id, source_url, content_hash, simhash, severity, domain, project, published_at, payload_json)
                VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
            )?;
            for sig in signals {
                let fp = simhash64(&format!("{} {}", sig.title, sig.summary)) as i64;
                let ch = content_hash(&sig.source_url, &sig.title);
                let json = serde_json::to_string(sig)?;
                let changed = stmt.execute(params![
                    sig.id,
                    sig.source_url,
                    ch,
                    fp,
                    sig.severity,
                    sig.domain,
                    sig.project,
                    sig.published_at,
                    json
                ])?;
                inserted += changed;
            }
        }
        tx.commit()?;
        Ok(inserted)
    }

    pub fn upsert_history(&mut self, items: &[HistoryArchiveItem]) -> anyhow::Result<usize> {
        let tx = self.conn.transaction()?;
        let mut inserted = 0usize;
        {
            let mut stmt = tx.prepare(
                "INSERT OR IGNORE INTO history_archive
                (id, month, category, date, content_hash, source_url, payload_json)
                VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            )?;
            for item in items {
                let json = serde_json::to_string(item)?;
                inserted += stmt.execute(params![
                    item.id,
                    item.month,
                    item.category,
                    item.date,
                    item.content_hash,
                    item.source_url,
                    json
                ])?;
            }
        }
        tx.commit()?;
        Ok(inserted)
    }

    pub fn replace_social_posts(&mut self, posts: &[SocialPostItem]) -> anyhow::Result<()> {
        let tx = self.conn.transaction()?;
        tx.execute("DELETE FROM social_posts", [])?;
        {
            let mut stmt = tx.prepare(
                "INSERT OR REPLACE INTO social_posts
                (id, platform, topic, engagement_score, simhash, url, payload_json)
                VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            )?;
            for p in posts {
                let fp = simhash64(&p.title) as i64;
                let json = serde_json::to_string(p)?;
                stmt.execute(params![
                    p.id,
                    p.platform,
                    p.topic,
                    p.engagement_score,
                    fp,
                    p.url,
                    json
                ])?;
            }
        }
        tx.commit()?;
        Ok(())
    }

    pub fn load_simhash_index(&self) -> anyhow::Result<(SimHashIndex, HashSet<String>)> {
        let mut idx = SimHashIndex::new(5);
        let mut urls = HashSet::new();
        let mut stmt = self.conn.prepare("SELECT id, source_url, simhash FROM signals")?;
        let rows = stmt.query_map([], |row| {
            let id: String = row.get(0)?;
            let url: String = row.get(1)?;
            let sh: i64 = row.get(2)?;
            Ok((id, url, sh as u64))
        })?;
        for r in rows {
            let (id, url, sh) = r?;
            idx.insert(sh, id);
            urls.insert(url);
        }
        Ok((idx, urls))
    }

    pub fn load_all_signals(&self, limit: usize) -> anyhow::Result<Vec<RadarSignal>> {
        let mut stmt = self
            .conn
            .prepare("SELECT payload_json FROM signals ORDER BY published_at DESC, rowid DESC LIMIT ?1")?;
        let rows = stmt.query_map(params![limit as i64], |r| r.get::<_, String>(0))?;
        let mut out = Vec::new();
        for row in rows {
            out.push(serde_json::from_str(&row?)?);
        }
        Ok(out)
    }

    pub fn load_circuit_errors(&self) -> anyhow::Result<HashMap<String, u32>> {
        let mut stmt = self
            .conn
            .prepare("SELECT source_name, consecutive_errors FROM circuit_breaker")?;
        let rows = stmt.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, u32>(1)?)))?;
        let mut map = HashMap::new();
        for r in rows {
            let (name, cnt) = r?;
            map.insert(name, cnt);
        }
        Ok(map)
    }

    pub fn update_circuit_breaker(
        &mut self,
        source_name: &str,
        consecutive_errors: u32,
        status: &str,
        latency_ms: u64,
        checked_at: &str,
    ) -> anyhow::Result<()> {
        self.conn.execute(
            "INSERT INTO circuit_breaker (source_name, consecutive_errors, last_status, last_latency_ms, last_checked_at)
             VALUES (?1, ?2, ?3, ?4, ?5)
             ON CONFLICT(source_name) DO UPDATE SET
               consecutive_errors = excluded.consecutive_errors,
               last_status = excluded.last_status,
               last_latency_ms = excluded.last_latency_ms,
               last_checked_at = excluded.last_checked_at",
            params![source_name, consecutive_errors, status, latency_ms as i64, checked_at],
        )?;
        Ok(())
    }

    pub fn append_audit_chain(
        &mut self,
        run_id: &str,
        timestamp: &str,
        mode: &str,
        added: usize,
        deduped: usize,
        errors: usize,
    ) -> anyhow::Result<AuditLogEntry> {
        let audit_json_path = self.data_dir().join("audit-log.json");
        let mut entries: Vec<AuditLogEntry> = if audit_json_path.exists() {
            serde_json::from_str(&fs::read_to_string(&audit_json_path)?)?
        } else {
            Vec::new()
        };

        let prev_hash = entries
            .first()
            .map(|e| e.hash.clone())
            .unwrap_or_else(|| "0".repeat(64));

        let payload = format!("{run_id}|{timestamp}|{mode}|{added}|{deduped}|{errors}|{prev_hash}");
        let mut hasher = Sha256::new();
        hasher.update(payload.as_bytes());
        let hash = hex::encode(hasher.finalize());

        self.conn.execute(
            "INSERT INTO audit_chain (run_id, timestamp, mode, added, deduped, errors, prev_hash, hash)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
            params![run_id, timestamp, mode, added as i64, deduped as i64, errors as i64, prev_hash, hash],
        )?;

        let entry = AuditLogEntry {
            run_id: run_id.to_string(),
            timestamp: timestamp.to_string(),
            mode: mode.to_string(),
            added,
            deduped,
            errors,
            prev_hash,
            hash,
        };

        entries.insert(0, entry.clone());
        entries.truncate(100);
        atomic_write_text(&audit_json_path, &(serde_json::to_string_pretty(&entries)? + "\n"))?;

        let ndjson_path = self.data_dir().join("audit-log.ndjson");
        let existing_ndjson = if ndjson_path.exists() {
            fs::read_to_string(&ndjson_path)?
        } else {
            String::new()
        };
        let next_ndjson = format!("{}{}\n", existing_ndjson, serde_json::to_string(&entry)?);
        atomic_write_text(&ndjson_path, &next_ndjson)?;

        Ok(entry)
    }

    pub fn write_status_and_compliance(
        &self,
        status: &SyncStatusReport,
        compliance: &ComplianceReport,
    ) -> anyhow::Result<()> {
        atomic_write_text(
            &self.data_dir().join("sync-status.json"),
            &(serde_json::to_string_pretty(status)? + "\n"),
        )?;
        atomic_write_text(
            &self.data_dir().join("compliance-report.json"),
            &(serde_json::to_string_pretty(compliance)? + "\n"),
        )?;
        Ok(())
    }

    pub fn export_snapshots(
        &self,
        signals: &[RadarSignal],
        history: &[HistoryArchiveItem],
        social: Option<&SocialPulseReport>,
        rss_xml: &str,
    ) -> anyhow::Result<()> {
        atomic_write_text(
            &self.data_dir().join("radar.json"),
            &(serde_json::to_string_pretty(signals)? + "\n"),
        )?;
        atomic_write_text(
            &self.data_dir().join("history-2026-12.json"),
            &(serde_json::to_string_pretty(history)? + "\n"),
        )?;
        if let Some(soc) = social {
            atomic_write_text(
                &self.data_dir().join("social-pulse.json"),
                &(serde_json::to_string_pretty(soc)? + "\n"),
            )?;
        }
        atomic_write_text(&self.root.join("public").join("rss.xml"), rss_xml)?;
        Ok(())
    }

    pub fn count_stats(&self) -> anyhow::Result<(usize, usize, usize)> {
        let s: usize = self.conn.query_row("SELECT COUNT(*) FROM signals", [], |r| r.get(0))?;
        let h: usize = self.conn.query_row("SELECT COUNT(*) FROM history_archive", [], |r| r.get(0))?;
        let p: usize = self.conn.query_row("SELECT COUNT(*) FROM social_posts", [], |r| r.get(0))?;
        Ok((s, h, p))
    }
}

pub fn content_hash(url: &str, title: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(format!("{}|{}", url.trim().to_ascii_lowercase(), title.trim().to_ascii_lowercase()).as_bytes());
    hex::encode(hasher.finalize())[..16].to_string()
}

pub fn atomic_write_text(path: &Path, content: &str) -> anyhow::Result<()> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    let tmp = path.with_extension("tmp");
    fs::write(&tmp, content.as_bytes())?;
    fs::rename(&tmp, path)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::SignalDiff;

    #[test]
    fn sqlite_wal_upsert_and_simhash_index_roundtrip() {
        let mut store = DataStore::open_in_memory(".").unwrap();
        let sig = RadarSignal {
            id: "sig-test".into(),
            title: "Rust WAL Store Benchmark".into(),
            summary: "Fast atomic transaction commit".into(),
            severity: "release".into(),
            domain: "systems".into(),
            project: "aikjx/rust".into(),
            version: "v1.0".into(),
            published_at: "2026-12-16".into(),
            source_name: "Test".into(),
            source_url: "https://aikjx.com/test".into(),
            tags: vec!["rust".into()],
            confidence: "verified-primary".into(),
            fusion_note: None,
            diff: SignalDiff {
                before: "old".into(),
                after: "new".into(),
                impact_scope: "all".into(),
                migration_command: None,
            },
            action_checklist: vec!["verify".into()],
        };
        let n = store.upsert_signals(&[sig]).unwrap();
        assert_eq!(n, 1);
        let (idx, urls) = store.load_simhash_index().unwrap();
        assert!(urls.contains("https://aikjx.com/test"));
        let fp = simhash64("Rust WAL Store Benchmark Fast atomic transaction commit");
        assert!(idx.find_near_duplicate(fp).is_some());
    }
}
