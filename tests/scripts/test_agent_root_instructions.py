"""静的検証: コンパクト Root は移行 Rule ID と操作前必読経路を保持する。

ここで検証するのはファイルと静的文言だけ。Codex の実際の Instructions 自動読込、
Task に応じた Must Read、GitHub App の実 E2E まで成功したとは主張しない。
"""

from pathlib import Path
import re
import unittest

REPO = Path(__file__).resolve().parents[2]
ROOT = REPO / "AGENTS.md"
REGISTRY = REPO / "docs/plans/agent-instruction-migration/rule-migration-map.md"
OPERATIONS = REPO / "docs/agent/github-operations.md"
ORCHESTRATION = REPO / "docs/agent/codex-orchestration.md"
IDS = re.compile(r"\[([A-Z]+-\d{2})\]")
MAP_IDS = re.compile(r"^\| ([A-Z]+-\d{2}) \|", re.MULTILINE)
DOC_REFERENCES = re.compile(r"`(docs/agent/[-A-Za-z0-9_.]+\.md)`")


class CompactRootInstructionsTest(unittest.TestCase):
    def test_root_has_all_mapped_unique_rules_and_bounded_size(self):
        root = ROOT.read_text()
        mapped = MAP_IDS.findall(REGISTRY.read_text())
        self.assertEqual(len(mapped), 35)
        self.assertEqual(len(set(mapped)), 35)
        self.assertEqual(set(IDS.findall(root)), set(mapped))
        self.assertLess(len(ROOT.read_bytes()), 16 * 1024)
        self.assertNotIn("未適用・レビュー専用", root)
        self.assertNotIn("新設予定", root)

    def test_each_referenced_operational_owner_exists(self):
        root = ROOT.read_text()
        paths = set(DOC_REFERENCES.findall(root))
        self.assertIn("docs/agent/github-operations.md", paths)
        self.assertIn("docs/agent/codex-orchestration.md", paths)
        self.assertIn("docs/agent/architecture-rules.md", paths)
        self.assertIn("docs/agent/framework-rules.md", paths)
        self.assertIn("docs/agent/presentation-rules.md", paths)
        self.assertIn("docs/agent/coding-rules.md", paths)
        for path in paths:
            with self.subTest(path=path):
                self.assertTrue((REPO / path).is_file())

    def test_orchestration_routes_pr_lifecycle_to_current_owner(self):
        # Root AGENTS.md の短縮で削除した旧 Section を、他の正式 Owner が
        # 今も参照してしまう Regression を検出する。
        orchestration = ORCHESTRATION.read_text()
        legacy_target = "`AGENTS.md` の `GitHub development task pull request lifecycle`"
        current_target = "`docs/agent/github-operations.md` の `GitHub development task pull request lifecycle`"
        self.assertNotIn(legacy_target, orchestration)
        self.assertIn(current_target, orchestration)

    def test_github_operations_owner_preserves_named_guards(self):
        operations = OPERATIONS.read_text()
        for marker in (
            "## Branch naming",
            "## GitHub development operations",
            "## GitHub pull request conversation comments",
            "## GitHub development task pull request lifecycle",
            "## GitHub review operations",
            "## Designer PR の `update-branch`",
            "`main` / `master`",
            "expected_head_sha",
        ):
            with self.subTest(marker=marker):
                self.assertIn(marker, operations)


if __name__ == "__main__":
    unittest.main()
