"""Regression checks for PR #72 A-G historical Codex quota extraction.

No real Codex logs, auth credentials, session identifiers, or network access.
Run: python3 -m unittest discover -s tests/scripts -p 'test_codex_pr72_quota_reconstruct.py'
"""
import importlib.util
import json
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[2] / "scripts" / "codex_pr72_quota_reconstruct.py"
SPEC = importlib.util.spec_from_file_location("codex_pr72_quota_reconstruct", SCRIPT)
assert SPEC and SPEC.loader
quota = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(quota)


class QuotaReconstructionTests(unittest.TestCase):
    def setUp(self):
        self.start = datetime(2026, 10, 28, 7, 0, tzinfo=timezone.utc)
        self.reset = int((self.start + timedelta(hours=4)).timestamp())

    def reading(self, minute, used, *, reset=None):
        return {
            "at": (self.start + timedelta(minutes=minute)).isoformat(),
            "slot": "primary",
            "window_minutes": 300,
            "used_percent": used,
            "reset_at_unix": self.reset if reset is None else reset,
        }

    def test_three_second_reset_timestamp_drift_is_not_a_reset(self):
        result = quota.summarize_window([
            self.reading(0, 0),
            self.reading(1, 24, reset=self.reset + 3),
        ])
        self.assertEqual(result["observed_change_pp"], 24)
        self.assertFalse(result["possible_reset_or_ambiguity"])
        self.assertEqual(result["reset_drift_seconds"], 3)

    def test_material_usage_drop_requires_review(self):
        result = quota.summarize_window([
            self.reading(0, 92),
            self.reading(2, 0, reset=self.reset + 3),
            self.reading(5, 4, reset=self.reset + 3),
        ])
        self.assertIsNone(result["observed_change_pp"])
        self.assertTrue(result["possible_reset_or_ambiguity"])

    def test_real_scheduled_reset_crossing_requires_review(self):
        result = quota.summarize_window([
            self.reading(239, 95),
            self.reading(241, 1),
        ])
        self.assertIsNone(result["observed_change_pp"])

    def test_large_reset_timestamp_shift_requires_review(self):
        result = quota.summarize_window([
            self.reading(0, 10),
            self.reading(2, 12, reset=self.reset + 3600),
        ])
        self.assertIsNone(result["observed_change_pp"])

    def test_rollout_excludes_transcripts_from_output(self):
        with tempfile.TemporaryDirectory() as temp:
            file = Path(temp) / "rollout-fake.jsonl"
            event = {
                "timestamp": self.start.isoformat(),
                "type": "event_msg",
                "payload": {
                    "type": "token_count",
                    "private_prompt": "PRIVATE_PROMPT_DO_NOT_EXPORT",
                    "rate_limits": {
                        "primary": {
                            "used_percent": 24,
                            "window_minutes": 300,
                            "resets_at": self.reset,
                        }
                    },
                },
            }
            file.write_text("\n".join([
                json.dumps({"type": "response_item", "content": "PRIVATE_CONTENT"}),
                json.dumps(event),
            ]) + "\n", encoding="utf-8")
            readings = quota.inspect_rollout(file)
            output = json.dumps(readings)
            self.assertEqual(len(readings), 1)
            self.assertEqual(readings[0]["window_minutes"], 300)
            self.assertNotIn("PRIVATE_PROMPT", output)
            self.assertNotIn("PRIVATE_CONTENT", output)
            self.assertNotIn("resets_at", output)

    def test_sanitized_end_to_end_reconstruction(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            experiments = root / "experiments"
            sessions = root / "codex" / "sessions" / "2026" / "10" / "28"
            experiments.mkdir()
            sessions.mkdir(parents=True)
            sid = "00000000-0000-0000-0000-000000000001"
            snapshots = {
                "00-before.json": [],
                "01-after-old.json": [sid],
            }
            for name, ids in snapshots.items():
                (experiments / name).write_text(json.dumps({
                    "generated_at": (
                        self.start + timedelta(minutes=2 if name == "01-after-old.json" else -1)
                    ).isoformat(),
                    "codex": {"sessions": [{"id": item} for item in ids]}
                }), encoding="utf-8")
            path = sessions / f"rollout-2026-10-28T07-00-00-{sid}.jsonl"
            private_marker = "SECRET_MESSAGE_NOT_FOR_REPORT"
            messages = []
            for index, used in enumerate((0, 24)):
                messages.append(json.dumps({
                    "timestamp": (self.start + timedelta(minutes=index)).isoformat(),
                    "type": "event_msg",
                    "payload": {
                        "type": "token_count",
                        "other_text": private_marker,
                        "rate_limits": {"primary": {
                            "used_percent": used,
                            "window_minutes": 300,
                            "resets_at": self.reset + index * 3,
                        }},
                    },
                }))
            path.write_text("\n".join(messages) + "\n", encoding="utf-8")
            report = quota.reconstruct(experiments, root / "codex")
            result = report["trials"]["A"]["windows"]["300m"]
            self.assertEqual(result["observed_change_pp"], 24)
            self.assertEqual(report["trials"]["A"]["collector_session_count"], 1)
            published = json.dumps(report) + quota.render_markdown(report)
            self.assertNotIn(sid, published)
            self.assertNotIn(private_marker, published)
            self.assertNotIn(str(root), published)
            self.assertTrue(report["warnings"])  # B-G snapshots are intentionally absent.


    def test_resumed_session_does_not_change_fixed_snapshot_trial(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            experiments = root / "experiments"
            sessions = root / "codex" / "sessions" / "2026" / "10" / "28"
            experiments.mkdir()
            sessions.mkdir(parents=True)
            sid = "00000000-0000-0000-0000-000000000111"
            for name, ids, minute in (
                ("00-before.json", [], -1),
                ("01-after-old.json", [sid], 2),
            ):
                (experiments / name).write_text(json.dumps({
                    "generated_at": (self.start + timedelta(minutes=minute)).isoformat(),
                    "codex": {"sessions": [{"id": item} for item in ids]},
                }), encoding="utf-8")
            path = sessions / f"rollout-2026-10-28T07-00-00-{sid}.jsonl"

            def event(minute, value):
                return json.dumps({
                    "timestamp": (self.start + timedelta(minutes=minute)).isoformat(),
                    "type": "event_msg",
                    "payload": {"type": "token_count", "rate_limits": {
                        "primary": {"used_percent": value, "window_minutes": 300,
                                    "resets_at": self.reset}}},
                })

            # The before snapshot has already been taken; an event at -2 is
            # outside the historical window, just like a later resumed chat.
            path.write_text("\n".join((event(-2, 91), event(0, 0), event(1, 24))) + "\n",
                            encoding="utf-8")
            first = quota.reconstruct(experiments, root / "codex")
            with path.open("a", encoding="utf-8") as handle:
                handle.write(event(20, 40) + "\n")
            second = quota.reconstruct(experiments, root / "codex")
            self.assertEqual(first["trials"]["A"], second["trials"]["A"])
            result = second["trials"]["A"]["windows"]["300m"]
            self.assertEqual(result["samples"], 2)
            self.assertEqual(result["observed_change_pp"], 24)
            self.assertEqual(second["trials"]["A"]["window_end_utc"],
                             (self.start + timedelta(minutes=2)).isoformat(timespec="seconds"))

    def test_invalid_capture_time_skips_trial_instead_of_scanning_to_present(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            experiments = root / "experiments"
            (root / "codex" / "sessions").mkdir(parents=True)
            experiments.mkdir()
            for name, data in (
                ("00-before.json", {"generated_at": "2026-10-28T07:00:00Z"}),
                ("01-after-old.json", {"generated_at": "not a timestamp"}),
            ):
                (experiments / name).write_text(json.dumps({
                    **data, "codex": {"sessions": [{"id": "not-a-real-session"}]}
                }), encoding="utf-8")
            report = quota.reconstruct(experiments, root / "codex")
            self.assertNotIn("A", report["trials"])
            self.assertTrue(any("invalid collector time window" in w for w in report["warnings"]))


if __name__ == "__main__":
    unittest.main()
