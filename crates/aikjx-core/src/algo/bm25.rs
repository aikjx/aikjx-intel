//! Okapi BM25 倒排索引 + 热度混合排序引擎（亚毫秒级全维检索）。

use std::collections::{HashMap, HashSet};

use super::tokenize;

#[derive(Debug, Clone)]
pub struct IndexedDocument {
    pub id: String,
    pub kind: String,
    pub title: String,
    pub summary: String,
    pub url: String,
    pub tags: Vec<String>,
    pub boost: f64,
}

#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchHit {
    pub id: String,
    pub kind: String,
    pub title: String,
    pub summary: String,
    pub url: String,
    pub score: f64,
}

#[derive(Debug, Default)]
pub struct Bm25Index {
    docs: Vec<IndexedDocument>,
    doc_lens: Vec<usize>,
    avg_dl: f64,
    postings: HashMap<String, Vec<(usize, u32)>>,
    k1: f64,
    b: f64,
}

impl Bm25Index {
    pub fn build(docs: Vec<IndexedDocument>) -> Self {
        let n = docs.len();
        let mut postings: HashMap<String, Vec<(usize, u32)>> = HashMap::new();
        let mut doc_lens = Vec::with_capacity(n);
        let mut total_len = 0usize;

        for (doc_id, doc) in docs.iter().enumerate() {
            let mut tf_map: HashMap<String, u32> = HashMap::new();
            // 标题权重 ×2，正文 ×1，标签 ×1.5
            for tok in tokenize(&doc.title) {
                *tf_map.entry(tok).or_insert(0) += 2;
            }
            for tag in &doc.tags {
                for tok in tokenize(tag) {
                    *tf_map.entry(tok).or_insert(0) += 2;
                }
            }
            for tok in tokenize(&doc.summary) {
                *tf_map.entry(tok).or_insert(0) += 1;
            }

            let dl: usize = tf_map.values().map(|&v| v as usize).sum();
            total_len += dl;
            doc_lens.push(dl.max(1));

            for (term, tf) in tf_map {
                postings.entry(term).or_default().push((doc_id, tf));
            }
        }

        let avg_dl = if n == 0 {
            1.0
        } else {
            (total_len as f64) / (n as f64)
        };

        Self {
            docs,
            doc_lens,
            avg_dl,
            postings,
            k1: 1.5,
            b: 0.75,
        }
    }

    pub fn len(&self) -> usize {
        self.docs.len()
    }

    pub fn is_empty(&self) -> bool {
        self.docs.is_empty()
    }

    pub fn search(&self, query: &str, limit: usize) -> Vec<SearchHit> {
        let q_tokens: Vec<String> = {
            let mut seen = HashSet::new();
            tokenize(query)
                .into_iter()
                .filter(|t| seen.insert(t.clone()))
                .collect()
        };
        if q_tokens.is_empty() || self.docs.is_empty() {
            return Vec::new();
        }

        let n = self.docs.len() as f64;
        let mut scores: HashMap<usize, f64> = HashMap::new();

        for term in &q_tokens {
            let Some(plist) = self.postings.get(term) else {
                continue;
            };
            let df = plist.len() as f64;
            let idf = ((n - df + 0.5) / (df + 0.5) + 1.0).ln();

            for &(doc_id, tf) in plist {
                let tf_f = tf as f64;
                let dl = self.doc_lens[doc_id] as f64;
                let denom = tf_f + self.k1 * (1.0 - self.b + self.b * (dl / self.avg_dl));
                let bm25 = idf * (tf_f * (self.k1 + 1.0)) / denom;
                *scores.entry(doc_id).or_insert(0.0) += bm25;
            }
        }

        let mut ranked: Vec<(usize, f64)> = scores
            .into_iter()
            .map(|(doc_id, s)| {
                let hybrid = s * (1.0 + 0.12 * self.docs[doc_id].boost.max(0.0).ln_1p());
                (doc_id, hybrid)
            })
            .collect();

        ranked.sort_by(|a, b| b.1.total_cmp(&a.1));
        ranked
            .into_iter()
            .take(limit)
            .map(|(doc_id, score)| {
                let d = &self.docs[doc_id];
                SearchHit {
                    id: d.id.clone(),
                    kind: d.kind.clone(),
                    title: d.title.clone(),
                    summary: d.summary.clone(),
                    url: d.url.clone(),
                    score: (score * 1000.0).round() / 1000.0,
                }
            })
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ranks_relevant_cjk_and_english_docs_first() {
        let idx = Bm25Index::build(vec![
            IndexedDocument {
                id: "1".into(),
                kind: "radar".into(),
                title: "Lean 4 形式化数学证明浪潮".into(),
                summary: "使用 Lean 4 验证四维光滑庞加莱猜想与奇点消解".into(),
                url: "https://aikjx.com/1".into(),
                tags: vec!["数学".into(), "Lean".into()],
                boost: 10.0,
            },
            IndexedDocument {
                id: "2".into(),
                kind: "radar".into(),
                title: "Tailwind CSS v4 发布".into(),
                summary: "CSS-first 配置替代 JS 配置".into(),
                url: "https://aikjx.com/2".into(),
                tags: vec!["前端".into()],
                boost: 100.0,
            },
        ]);

        let hits = idx.search("Lean 形式化数学", 5);
        assert_eq!(hits.first().map(|h| h.id.as_str()), Some("1"));
    }
}
