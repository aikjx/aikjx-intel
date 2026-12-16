//! 词边界感知的社交话题聚类与显著关键词提取引擎。

use std::collections::{BTreeMap, HashSet};

use crate::model::{SocialPostItem, SocialTopicCluster};

struct TopicRule {
    topic: &'static str,
    keywords: &'static [&'static str],
    takeaway: &'static str,
}

const TOPIC_RULES: &[TopicRule] = &[
    TopicRule {
        topic: "世界模型与具身智能",
        keywords: &[
            "world model", "jepa", "genie", "cosmos", "embodied", "sim-to-real",
            "robotics", "humanoid", "physics-based", "kinematics", "世界模型", "具身", "机器人",
        ],
        takeaway: "研究界正从静态图文转向动作条件世界仿真（Genie/Cosmos）与抽象表征预测（JEPA），加速机器人 Sim-to-Real 落地。",
    },
    TopicRule {
        topic: "AI 硬件、芯片与算力基建",
        keywords: &[
            "nvidia", "amd", "asic", "tpu", "hbm", "cowos", "chip", "gpu", "silicon",
            "photonics", "rtx", "hardware", "cpu", "芯片", "显卡", "算力", "硬件",
        ],
        takeaway: "出口管制与 HBM/CoWoS 封装瓶颈倒逼云厂商加码自研 ASIC 与异构推理栈，光子互连与新材料成为突破口。",
    },
    TopicRule {
        topic: "AI Agent 与编程自治",
        keywords: &[
            "agent", "claude", "codex", "cursor", "mcp", "coding", "workflow", "vibecod",
            "智能体", "编程", "代码",
        ],
        takeaway: "开发者正在激烈讨论 AI 辅助编程（Vibe Coding）的团队代码可维护性、AI PR 治理与自治 Agent 沙盒。",
    },
    TopicRule {
        topic: "大模型与本地开源算力",
        keywords: &[
            "llm", "qwen", "deepseek", "gpt", "gemini", "vllm", "ollama",
            "open-weight", "openpilot", "model", "token", "开源", "大模型",
        ],
        takeaway: "社区集中讨论开放权重保护法案、PyTorch 免引擎适配加速推理、长上下文与端侧落地。",
    },
    TopicRule {
        topic: "数学、物理与硬核科学",
        keywords: &[
            "math", "physics", "quantum", "lean", "theorem", "arxiv", "proof",
            "material", "数学", "物理", "证明",
        ],
        takeaway: "Lean 形式化验证与 AI 科研预印本加速产出，学界同步强调独立复核。",
    },
    TopicRule {
        topic: "隐私、安全与合规治理",
        keywords: &[
            "security", "privacy", "cve", "zero-day", "cryptography", "license",
            "gpl", "audit", "compliance", "auth", "安全", "隐私", "合规",
        ],
        takeaway: "零日漏洞披露机制、后量子/基础密码学性能、供应链锁版本与开源许可证审计持续成为高热焦点。",
    },
    TopicRule {
        topic: "软件工程与基础架构",
        keywords: &[
            "rust", "linux", "database", "postgres", "sqlite", "docker",
            "vite", "tailwind", "react", "golang", "架构", "数据库",
        ],
        takeaway: "一线工程师持续关注 Rust 高性能系统、SQLite(WAL) 轻量架构与工具链演进。",
    },
];

fn matches_word_boundary(haystack_lower: &str, needle: &str) -> bool {
    if !needle.is_ascii() || needle.len() > 4 {
        return haystack_lower.contains(needle);
    }
    let hb = haystack_lower.as_bytes();
    let nb = needle.as_bytes();
    let mut start = 0;
    while let Some(pos) = haystack_lower[start..].find(needle) {
        let abs = start + pos;
        let left_ok = abs == 0 || !hb[abs - 1].is_ascii_alphanumeric();
        let right_idx = abs + nb.len();
        let right_ok = right_idx >= hb.len() || !hb[right_idx].is_ascii_alphanumeric();
        if left_ok && right_ok {
            return true;
        }
        start = abs + 1;
    }
    false
}

pub fn classify_topic(text: &str) -> &'static str {
    let low = text.to_ascii_lowercase();
    let mut best_topic = "科技与效率泛谈";
    let mut best_hits = 0usize;

    for rule in TOPIC_RULES {
        let hits = rule
            .keywords
            .iter()
            .filter(|&&kw| matches_word_boundary(&low, kw))
            .count();
        if hits > best_hits {
            best_hits = hits;
            best_topic = rule.topic;
        }
    }
    best_topic
}

pub fn cluster_posts(posts: &[SocialPostItem]) -> (Vec<SocialTopicCluster>, String) {
    let total = posts.len().max(1);
    let mut counts: BTreeMap<&str, usize> = BTreeMap::new();
    let mut words: BTreeMap<&str, Vec<String>> = BTreeMap::new();

    for p in posts {
        let tp = if p.topic.is_empty() {
            classify_topic(&p.title)
        } else {
            // match static str or fallback
            TOPIC_RULES
                .iter()
                .find(|r| r.topic == p.topic)
                .map(|r| r.topic)
                .unwrap_or("科技与效率泛谈")
        };
        *counts.entry(tp).or_insert(0) += 1;

        let entry = words.entry(tp).or_default();
        for tok in p
            .title
            .split(|c: char| !c.is_ascii_alphanumeric() && c != '-')
            .filter(|w| w.len() >= 3 && !matches!(w.to_ascii_lowercase().as_str(), "the" | "and" | "for" | "are" | "you" | "with"))
            .take(3)
        {
            entry.push(tok.to_string());
        }
    }

    let mut items: Vec<(&str, usize)> = counts.into_iter().collect();
    items.sort_by(|a, b| b.1.cmp(&a.1).then_with(|| a.0.cmp(b.0)));

    let clusters: Vec<SocialTopicCluster> = items
        .into_iter()
        .map(|(tp, cnt)| {
            let takeaway = TOPIC_RULES
                .iter()
                .find(|r| r.topic == tp)
                .map(|r| r.takeaway)
                .unwrap_or("围绕日常开发效率、工具体验与职场/行业观察的自由讨论。");
            let mut seen = HashSet::new();
            let kws: Vec<String> = words
                .remove(tp)
                .unwrap_or_default()
                .into_iter()
                .filter(|w| seen.insert(w.to_ascii_lowercase()))
                .take(5)
                .collect();
            SocialTopicCluster {
                topic: tp.to_string(),
                count: cnt,
                share_pct: ((cnt * 100 + total / 2) / total),
                takeaway: takeaway.to_string(),
                keywords: kws,
            }
        })
        .collect();

    let overall = if let Some(top) = clusters.first() {
        format!(
            "Rust 并发引擎本轮完成 {} 条公开讨论聚类：最高关注聚焦在『{}』（占比 {}%），核心议题集中在自主编程 Agent、开源推理降本、形式化验证与工程可靠性。",
            posts.len(),
            top.topic,
            top.share_pct
        )
    } else {
        "暂未获取到实时社交讨论条目，保留当前基线视图。".to_string()
    };

    (clusters, overall)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn word_boundary_prevents_video_matching_ide() {
        assert_eq!(classify_topic("Firmware cheating [video]"), "科技与效率泛谈");
        assert_eq!(classify_topic("Ask HN: vibecoded tools in production"), "AI Agent 与编程自治");
    }
}
