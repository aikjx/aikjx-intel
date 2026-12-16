import unittest
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from updater import daily_sync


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
            "project": "example/repo",
            "url": "https://example.com/releases.atom",
        }
        items = daily_sync.parse_feed_xml(SAMPLE_ATOM, src)
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["severity"], "breaking")
        self.assertIn("Removed deprecated /sse endpoint.", items[0]["summary"])
        self.assertEqual(items[0]["publishedAt"], "2026-12-16")

    def test_merge_deduplicates_by_source_url(self) -> None:
        existing = [{"id": "1", "sourceUrl": "https://a.test/1", "title": "old"}]
        incoming = [
            {"id": "new-1", "sourceUrl": "https://a.test/1", "title": "dup"},
            {"id": "new-2", "sourceUrl": "https://a.test/2", "title": "fresh"},
        ]
        merged = daily_sync.merge_signals(existing, incoming)
        self.assertEqual(len(merged), 2)
        self.assertEqual(merged[0]["id"], "new-2")

    def test_offline_dry_run_honest_status(self) -> None:
        report = daily_sync.run_sync(dry_run=True, offline=True)
        self.assertEqual(report["mode"], "seed")
        self.assertTrue(all(s["status"] == "skipped" for s in report["sources"]))

    def test_render_rss_escapes_xml(self) -> None:
        rss = daily_sync.render_rss(
            [{"id": "a", "title": "Test & <Verify>", "sourceUrl": "https://aikjx.com", "summary": "OK"}]
        )
        self.assertIn("Test &amp; &lt;Verify&gt;", rss)


if __name__ == "__main__":
    unittest.main()
