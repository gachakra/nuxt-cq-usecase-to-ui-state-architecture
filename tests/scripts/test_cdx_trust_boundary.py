"""Privileged jobs must never obtain App keys from PR or arbitrary refs.

The conditions here are defense in depth. Environment branch restrictions,
protected main, owner-only administrative access, and credential cutover are
separate prerequisites; these source checks do not prove live enforcement.
"""
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[2]


class TrustBoundaryTests(unittest.TestCase):
    def test_each_app_token_job_has_the_public_main_owner_gate(self):
        for role, count in (("develop", 4), ("design", 5), ("review", 3)):
            content = (ROOT / ".github/workflows" / f"cdx-{role}.yml").read_text()
            jobs = re.split(r"(?m)^  ([a-z][a-z-]+):\s*$", content.split("\njobs:\n", 1)[1])
            privileged = 0
            for name, job in zip(jobs[1::2], jobs[2::2]):
                if "uses: actions/create-github-app-token@" not in job:
                    continue
                privileged += 1
                with self.subTest(role=role, job=name):
                    condition = job.split("    if: >-\n", 1)[1].split("\n    environment:", 1)[0]
                    for clause in (
                        "github.event_name == 'workflow_dispatch'",
                        "(github.repository_id == '1359386446' || github.repository_id == '1462897664')",
                        "github.repository_owner_id == '12749677'",
                        "github.event.repository.visibility == 'public'",
                        "github.ref == 'refs/heads/main'",
                        "github.ref_protected == true",
                        f"github.workflow_ref == format('{{0}}/.github/workflows/cdx-{role}.yml@refs/heads/main', github.repository)",
                        "github.actor_id == '12749677'",
                        "github.actor == 'gachakra'",
                        "github.triggering_actor == 'gachakra'",
                        "github.run_attempt == '1'",
                    ):
                        self.assertIn(clause + " &&", condition)
                    self.assertIn(f"environment: cdx-{role}-privileged", job)
                    self.assertIn(f"secrets.CDX_{role.upper()}_PRIVILEGED_PRIVATE_KEY_V1", job)
                    self.assertNotIn("github.event.pull_request", condition)
            self.assertEqual(privileged, count)
            self.assertNotIn(f"secrets.CDX_{role.upper()}_PRIVATE_KEY", content)

    def test_pull_request_ci_has_no_app_token_or_environment(self):
        for role in ("develop", "design", "review"):
            content = (ROOT / ".github/workflows" / f"cdx-{role}.yml").read_text()
            job = re.split(r"(?m)^  [a-z][a-z-]+:\s*$",
                           content.split("  verify-dispatch-helper:\n", 1)[1])[0]
            self.assertIn("github.event_name == 'pull_request'", job)
            self.assertIn("contents: read", job)
            self.assertIn("persist-credentials: false", job)
            self.assertNotIn("secrets.", job)
            self.assertNotIn("create-github-app-token@", job)
            self.assertNotIn("environment:", job)


if __name__ == "__main__":
    unittest.main()
