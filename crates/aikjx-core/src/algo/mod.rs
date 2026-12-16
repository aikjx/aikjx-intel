//! 核心算法子模块：分词器、SimHash LSH 近重检测、Okapi BM25 检索、Aho-Corasick 合规扫描与主题聚类。

pub mod ac_compliance;
pub mod bm25;
pub mod clustering;
pub mod simhash;

/// 中英文混合高性能分词器：
/// - ASCII 字母数字连续词（转小写）
/// - CJK 汉字提取单字 + 二元组（bigrams），兼顾精确检索与局部语义。
pub fn tokenize(text: &str) -> Vec<String> {
    let mut tokens = Vec::with_capacity(text.len() / 4 + 4);
    let mut ascii_buf = String::new();
    let mut cjk_chars: Vec<char> = Vec::new();

    for ch in text.chars() {
        if ch.is_ascii_alphanumeric() || ch == '-' || ch == '_' || ch == '.' {
            if !cjk_chars.is_empty() {
                push_cjk_tokens(&cjk_chars, &mut tokens);
                cjk_chars.clear();
            }
            let lower = ch.to_ascii_lowercase();
            if lower == '-' || lower == '_' || lower == '.' {
                if !ascii_buf.is_empty() {
                    tokens.push(std::mem::take(&mut ascii_buf));
                }
            } else {
                ascii_buf.push(lower);
            }
        } else if is_cjk(ch) {
            if !ascii_buf.is_empty() {
                tokens.push(std::mem::take(&mut ascii_buf));
            }
            cjk_chars.push(ch);
        } else {
            if !ascii_buf.is_empty() {
                tokens.push(std::mem::take(&mut ascii_buf));
            }
            if !cjk_chars.is_empty() {
                push_cjk_tokens(&cjk_chars, &mut tokens);
                cjk_chars.clear();
            }
        }
    }

    if !ascii_buf.is_empty() {
        tokens.push(ascii_buf);
    }
    if !cjk_chars.is_empty() {
        push_cjk_tokens(&cjk_chars, &mut tokens);
    }
    tokens
}

#[inline]
fn is_cjk(ch: char) -> bool {
    matches!(ch as u32, 0x4E00..=0x9FFF | 0x3400..=0x4DBF)
}

fn push_cjk_tokens(chars: &[char], out: &mut Vec<String>) {
    for &c in chars {
        let mut s = String::with_capacity(4);
        s.push(c);
        out.push(s);
    }
    for win in chars.windows(2) {
        let mut bg = String::with_capacity(8);
        bg.push(win[0]);
        bg.push(win[1]);
        out.push(bg);
    }
}
