//! 64-bit SimHash + 4×16-bit 抽屉原理 LSH 索引，实现 O(1) 均摊近重复内容识别（汉明距离 <= 3）。

use std::collections::HashMap;

use super::tokenize;

#[inline]
pub fn fnv1a_64(bytes: &[u8]) -> u64 {
    let mut hash: u64 = 0xcbf29ce484222325;
    for &b in bytes {
        hash ^= b as u64;
        hash = hash.wrapping_mul(0x100000001b3);
    }
    // Murmur3-style avalanche finalizer for better bit dispersion
    hash ^= hash >> 33;
    hash = hash.wrapping_mul(0xff51afd7ed558ccd);
    hash ^= hash >> 33;
    hash = hash.wrapping_mul(0xc4ceb9fe1a85ec53);
    hash ^ (hash >> 33)
}

/// 计算文本的 64 位 SimHash 指纹（过滤高频虚词以提升跨来源标题+摘要去重稳定性）。
pub fn simhash64(text: &str) -> u64 {
    let tokens: Vec<String> = tokenize(text)
        .into_iter()
        .filter(|t| !matches!(t.as_str(), "and" | "the" | "for" | "of" | "in" | "to" | "a" | "an" | "is"))
        .collect();
    if tokens.is_empty() {
        return 0;
    }
    let mut weights = [0i32; 64];
    for tok in &tokens {
        let h = fnv1a_64(tok.as_bytes());
        let w = if tok.chars().count() >= 2 { 2 } else { 1 };
        for (bit, acc) in weights.iter_mut().enumerate() {
            if ((h >> bit) & 1) == 1 {
                *acc += w;
            } else {
                *acc -= w;
            }
        }
    }
    let mut fp = 0u64;
    for (bit, &acc) in weights.iter().enumerate() {
        if acc > 0 {
            fp |= 1u64 << bit;
        }
    }
    fp
}

#[inline]
pub fn hamming_distance(a: u64, b: u64) -> u32 {
    (a ^ b).count_ones()
}

/// 基于 7 段 9-bit 抽屉原理桶的近重索引：
/// 任意两份汉明距离 <= 6 的 64 位指纹，至少有 1 个 9-bit 段完全一致（7×9 = 63 bits）。
#[derive(Debug, Default)]
pub struct SimHashIndex {
    buckets: [HashMap<u16, Vec<(u64, String)>>; 7],
    max_distance: u32,
}

impl SimHashIndex {
    pub fn new(max_distance: u32) -> Self {
        Self {
            buckets: Default::default(),
            max_distance: max_distance.min(6),
        }
    }

    pub fn insert(&mut self, fingerprint: u64, id: impl Into<String>) {
        let id_str = id.into();
        for (band, map) in self.buckets.iter_mut().enumerate() {
            let key = ((fingerprint >> (band * 9)) & 0x1FF) as u16;
            map.entry(key).or_default().push((fingerprint, id_str.clone()));
        }
    }

    /// 查找与给定指纹汉明距离 <= max_distance 的首个已有 ID。
    pub fn find_near_duplicate(&self, fingerprint: u64) -> Option<(&str, u32)> {
        if fingerprint == 0 {
            return None;
        }
        for (band, map) in self.buckets.iter().enumerate() {
            let key = ((fingerprint >> (band * 9)) & 0x1FF) as u16;
            if let Some(candidates) = map.get(&key) {
                for (cand_fp, cand_id) in candidates {
                    let dist = hamming_distance(fingerprint, *cand_fp);
                    if dist <= self.max_distance {
                        return Some((cand_id.as_str(), dist));
                    }
                }
            }
        }
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_near_duplicate_headlines() {
        // 1. 标点与虚词差异完全免疫（dist == 0）
        let s1 = simhash64("vLLM v0.6.5 Release: FP8 KV Cache and Prefix Caching for Production");
        let s2 = simhash64("vLLM v0.6.5 Release: FP8 KV Cache & Prefix Caching for Production!");
        assert_eq!(hamming_distance(s1, s2), 0);

        // 2. 完整标题+摘要仅局部措辞微调（dist <= 6）
        let fp1 = simhash64(
            "vLLM v0.6.5 Release: FP8 KV Cache and Prefix Caching Performance Boost for Production Inference Clusters with PagedAttention and Fast Token Streaming Support",
        );
        let fp2 = simhash64(
            "vLLM v0.6.5 Release: FP8 KV Cache & Prefix Caching Performance Boost for Production Inference Servers with PagedAttention and Fast Token Streaming Support!",
        );
        let fp3 = simhash64(
            "Stanford physicists discover niobium phosphide conductivity in nanoscale chips",
        );

        assert!(hamming_distance(fp1, fp2) <= 6, "dist={}", hamming_distance(fp1, fp2));
        assert!(hamming_distance(fp1, fp3) > 10);

        let mut idx = SimHashIndex::new(6);
        idx.insert(fp1, "doc-1");
        assert_eq!(idx.find_near_duplicate(fp2).map(|x| x.0), Some("doc-1"));
        assert!(idx.find_near_duplicate(fp3).is_none());
    }
}
