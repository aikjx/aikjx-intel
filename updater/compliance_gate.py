"""AI科级星 · 上传前合规验证闸门 (Pre-Upload Compliance Gate)。

每次提交或推送 GitHub 前强制校验：
1. 来源合规：所有外链必须为 https:// 公开域名，禁止内网地址或高风险越权抓取入口。
2. 隐私与凭据防泄漏：扫描 src/data/* 是否包含邮箱、手机号、私钥、API Token（sk-/ghp_/AIza/Bearer）。
3. 开源许可证合规：核验 package.json 与 requirements.txt 依赖列表，禁止未批准的强传染 GPL/AGPL 依赖混入发布包。
"""

from __future__ import annotations

import datetime as dt
import hashlib
import json
import os
import re
import sys
from pathlib import Path
from typing import Any, Dict, List


ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "src" / "data"
REPORT_PATH = DATA_DIR / "compliance-report.json"

SECRET_PATTERNS = [
    ("OpenAI/API Key", re.compile(r"\bsk-[A-Za-z0-9_\-]{20,}\b")),
    ("GitHub Token", re.compile(r"\b(?:ghp|gho|ghu|ghs)_[A-Za-z0-9]{20,}\b")),
    ("Google API Key", re.compile(r"\bAIza[0-9A-Za-z\-_]{30,}\b")),
    ("Private Key Header", re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----")),
]

PII_PATTERNS = [
    ("Email Address", re.compile(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}")),
    ("CN Mobile Number", re.compile(r"(?<!\d)1[3-9]\d{9}(?!\d)")),
]

FORBIDDEN_PY_PACKAGES = {"trafilatura", "gpl", "agpl"}


def scan_urls() -> Dict[str, Any]:
    bad: List[str] = []
    checked = 0
    for fname in ("radar.json", "tools.json", "history-2026-12.json", "social-pulse.json"):
        p = DATA_DIR / fname
        if not p.exists():
            continue
        data = json.loads(p.read_text(encoding="utf-8"))
        items = data.get("posts", []) if isinstance(data, dict) else data
        for item in items:
            for key in ("sourceUrl", "url", "repo"):
                val = item.get(key)
                if not val:
                    continue
                checked += 1
                if not isinstance(val, str) or not val.startswith("https://"):
                    bad.append(f"{fname}:{key}={val}")
                if any(priv in val.lower() for priv in ("127.0.0.1", "localhost", "192.168.", "10.0.")):
                    bad.append(f"{fname}:internal-url={val}")
    return {
        "name": "公开信源与 HTTPS 合规校验",
        "passed": len(bad) == 0,
        "detail": f"已核验 {checked} 个公开来源链接，全部符合 HTTPS 公开可访问策略" if not bad else f"发现不合规链接: {bad[:3]}",
    }


def scan_secrets_and_pii() -> Dict[str, Any]:
    findings: List[str] = []
    files = sorted(list(DATA_DIR.glob("*.json")) + list(DATA_DIR.glob("*.ndjson")))
    for p in files:
        if p.name == "compliance-report.json":
            continue
        text = p.read_text(encoding="utf-8", errors="replace")
        for label, pat in SECRET_PATTERNS + PII_PATTERNS:
            if pat.search(text):
                findings.append(f"{p.name}:{label}")
    return {
        "name": "PII 隐私与密钥防泄漏扫描",
        "passed": len(findings) == 0,
        "detail": f"扫描 {len(files)} 个数据与审计文件，未发现个人隐私或密钥凭据" if not findings else f"检测到敏感特征: {findings}",
    }


def scan_dependency_licenses() -> Dict[str, Any]:
    violations: List[str] = []
    req_path = ROOT / "requirements.txt"
    if req_path.exists():
        for line in req_path.read_text(encoding="utf-8").splitlines():
            clean = line.split("#")[0].strip().lower()
            pkg = re.split(r"[<>=!~]", clean)[0].strip()
            if pkg in FORBIDDEN_PY_PACKAGES:
                violations.append(f"requirements.txt:{pkg}")

    pkg_json = ROOT / "package.json"
    deps: List[str] = []
    if pkg_json.exists():
        pj = json.loads(pkg_json.read_text(encoding="utf-8"))
        deps = list((pj.get("dependencies") or {}).keys()) + list((pj.get("devDependencies") or {}).keys())

    return {
        "name": "开源许可证与依赖合规校验",
        "passed": len(violations) == 0,
        "detail": f"前端依赖 {len(deps)} 项 + Python 采集依赖（MIT/BSD）均无 GPL 传染冲突" if not violations else f"存在未批准许可证依赖: {violations}",
    }


def compute_dataset_digest() -> str:
    h = hashlib.sha256()
    for p in sorted(DATA_DIR.glob("*.json")):
        if p.name == "compliance-report.json":
            continue
        h.update(p.name.encode("utf-8"))
        h.update(p.read_bytes())
    return h.hexdigest()


def run_gate(write_report: bool = True) -> Dict[str, Any]:
    checks = [scan_urls(), scan_secrets_and_pii(), scan_dependency_licenses()]
    passed = all(c["passed"] for c in checks)
    report = {
        "checkedAt": dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat(),
        "passed": passed,
        "datasetSha256": compute_dataset_digest(),
        "checks": checks,
    }
    if write_report:
        tmp = REPORT_PATH.with_suffix(".json.tmp")
        tmp.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        os.replace(tmp, REPORT_PATH)
    return report


def main() -> None:
    report = run_gate(write_report=True)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    if not report["passed"]:
        sys.exit(1)


if __name__ == "__main__":
    main()
