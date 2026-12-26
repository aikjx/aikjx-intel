import unittest
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from updater import compliance_gate, daily_sync, social_pulse


SAMPLE_ATOM = """<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Release notes</title>
  <entry>
    <title>v2.0.0 Breaking API Change</title>
    <link href="https://github.com/example/repo/releases/tag/v2.0.0"/>
    <updated>2026-12-16T08:00:00Z</updated>
    <content type="html">&lt;p&gt;Removed deprecated /sse endpoint.&lt;/p&gt;</content>
  </entry>
</feed>
"""


class TestDailySync(unittest.TestCase):
    def test_parse_atom_and_classify_breaking(self) -> None:
        src = {
            "name": "Example Releases",
            "kind": "github-releases",
            "domain": "ai-infra",
            "historyCategory": "AI",
            "project": "example/repo",
            "url": "https://example.com/releases.atom",
        }
        items = daily_sync.parse_feed_xml(SAMPLE_ATOM, src)
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["severity"], "breaking")
        self.assertIn("Removed deprecated /sse endpoint.", items[0]["summary"])
        self.assertEqual(items[0]["publishedAt"], "2026-12-16")
        self.assertEqual(items[0]["_historyCategory"], "AI")

    def test_parse_rss_rfc822_pubdate_uses_real_date(self) -> None:
        src = {
            "name": "Physics World",
            "kind": "physics-rss",
            "domain": "math-physics",
            "historyCategory": "物理",
            "project": "Physics World",
            "url": "https://physicsworld.com/feed/",
        }
        rss = """<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><item>
  <title>Quantum fluid spacetime</title>
  <link>https://physicsworld.com/a/quantum-fluid-spacetime/</link>
  <pubDate>Thu, 17 Dec 2026 10:00:00 +0000</pubDate>
  <description>Could spacetime behave like a quantum fluid?</description>
</item></channel></rss>
"""
        items = daily_sync.parse_feed_xml(rss, src)
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["publishedAt"], "2026-12-17")
        self.assertEqual(items[0]["severity"], "paper")

    def test_merge_deduplicates_and_strips_internal_keys(self) -> None:
        existing = [{"id": "1", "sourceUrl": "https://a.test/1", "title": "old"}]
        incoming = [
            {"id": "new-1", "sourceUrl": "https://a.test/1", "title": "dup", "_historyCategory": "AI"},
            {"id": "new-2", "sourceUrl": "https://a.test/2", "title": "fresh", "_historyCategory": "物理"},
        ]
        merged, added, deduped = daily_sync.merge_signals(existing, incoming)
        self.assertEqual(len(merged), 2)
        self.assertEqual(len(added), 1)
        self.assertEqual(deduped, 1)
        self.assertNotIn("_historyCategory", merged[0])

    def test_append_history_deduplicates_by_hash(self) -> None:
        existing_hist = [{"id": "h1", "contentHash": "abc", "sourceUrl": "https://a.test/1"}]
        added_raw = [
            {"id": "a1", "_contentHash": "abc", "sourceUrl": "https://a.test/1", "title": "dup"},
            {"id": "a2", "_contentHash": "def", "sourceUrl": "https://a.test/2", "title": "fresh", "_historyCategory": "数学"},
        ]
        hist = daily_sync.append_history(existing_hist, added_raw)
        self.assertEqual(len(hist), 2)
        self.assertEqual(hist[0]["category"], "数学")

    def test_offline_dry_run_honest_status(self) -> None:
        report = daily_sync.run_sync(dry_run=True, offline=True)
        self.assertEqual(report["mode"], "seed")
        self.assertTrue(all(s["status"] == "skipped" for s in report["sources"]))

    def test_render_rss_escapes_xml(self) -> None:
        rss = daily_sync.render_rss(
            [{"id": "a", "title": "Test & <Verify>", "sourceUrl": "https://aikjx.com", "summary": "OK"}]
        )
        self.assertIn("Test &amp; &lt;Verify&gt;", rss)

    def test_social_cluster_and_compliance_gate(self) -> None:
        posts = [
            {"id": "1", "title": "Claude Code Agent MCP workflow", "topic": social_pulse.classify_topic("Claude Code Agent MCP")},
            {"id": "2", "title": "Lean 4 math theorem proof", "topic": social_pulse.classify_topic("Lean 4 math theorem proof")},
        ]
        clusters, overall = social_pulse.build_clusters(posts)
        self.assertEqual(len(clusters), 2)
        self.assertIn("2 条实时讨论", overall)
        gate = compliance_gate.run_gate(write_report=False)
        self.assertIn("passed", gate)
        self.assertEqual(len(gate["checks"]), 3)


if __name__ == "__main__":
    unittest.main()
