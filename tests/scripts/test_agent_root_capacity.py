"""Regression guard for the adopted Codex project instruction byte budget.

This only checks the repository root file. Effective instruction delivery also
depends on global/nested AGENTS.md, client, trust and the launching directory.
"""

from pathlib import Path
import unittest


ROOT = Path(__file__).resolve().parents[2]
CAPACITY_BYTES = 98_304


class TestAgentRootCapacity(unittest.TestCase):
    def test_root_agents_utf8_bytes_do_not_exceed_configured_capacity(self) -> None:
        root_bytes = (ROOT / "AGENTS.md").read_bytes()
        self.assertLessEqual(
            len(root_bytes),
            CAPACITY_BYTES,
            "Root AGENTS.md exceeds 96 KiB; reduce content or revisit the "
            "project_doc_max_bytes design decision.",
        )


if __name__ == "__main__":
    unittest.main()
