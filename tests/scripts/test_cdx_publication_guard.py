"""Contract tests with a synthetic scanner and actual Git objects.

These tests exercise fail-closed orchestration, not Gitleaks detection quality.
No network, real credentials, or production scanner bypass is involved.
"""
import gzip
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]
GUARD = ROOT / "scripts/security/check-publication.py"


class PublicationGuardTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.directory = Path(self.temp.name)
        self.repo = self.directory / "repo"
        self.repo.mkdir()
        self.bin = self.directory / "bin"
        self.bin.mkdir()
        scanner = self.bin / "gitleaks"
        shutil.copyfile(ROOT / "tests/scripts/fixtures/fake_gitleaks.py", scanner)
        scanner.chmod(0o755)
        self.env = dict(os.environ, PATH=str(self.bin) + os.pathsep + os.environ["PATH"])
        self.git("init", "-q")
        self.git("config", "user.email", "fixture@example.invalid")
        self.git("config", "user.name", "Fixture")
        (self.repo / "initial.txt").write_text("initial\n")
        self.git("add", ".")
        self.git("commit", "-qm", "Initial")
        self.source = self.git("rev-parse", "HEAD").decode().strip()
        self.index = self.directory / "index"
        self.patch = self.directory / "patch"

    def git(self, *args, index=False):
        env = dict(self.env)
        if index:
            env["GIT_INDEX_FILE"] = str(self.index)
        return subprocess.check_output(["git", *args], cwd=self.repo, env=env)

    def freeze(self):
        self.git("read-tree", self.source, index=True)
        self.git("add", "-A", index=True)
        self.patch.write_bytes(self.git("diff", "--cached", "--binary",
                                       self.source, "--", index=True))

    def run_guard(self, patch=True, metadata=b"commit message\0", compressed=None, **extra):
        args = [sys.executable, str(GUARD)]
        if patch:
            args += ["--patch", str(self.patch), "--source-sha", self.source,
                     "--index", str(self.index)]
        if compressed is not None:
            args += ["--compressed-output", str(compressed)]
        return subprocess.run(args, cwd=self.repo, env=dict(self.env, **extra),
                              input=metadata, capture_output=True)

    def test_clean_frozen_text_and_metadata(self):
        (self.repo / "note.txt").write_text("clean content\n")
        self.freeze()
        result = self.run_guard()
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_sealed_artifact_contains_exact_scanned_bytes(self):
        (self.repo / "note.txt").write_text("clean content\n")
        self.freeze()
        before = self.patch.read_bytes()
        output = self.directory / "sealed.gz"
        result = self.run_guard(compressed=output)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(gzip.decompress(output.read_bytes()), before)
        self.assertEqual(result.stdout.strip(), hashlib.sha256(before).hexdigest().encode())

    def test_inspects_frozen_index_not_later_worktree(self):
        path = self.repo / "note.txt"
        path.write_text("TEST_PUBLICATION_DENIED\n")
        self.freeze()
        path.write_text("clean later content\n")
        result = self.run_guard()
        self.assertNotEqual(result.returncode, 0)
        self.assertNotIn(b"TEST_PUBLICATION_DENIED", result.stderr)
        self.assertNotIn(b"synthetic raw finding", result.stderr)

    def test_deleted_context_is_still_inspected(self):
        path = self.repo / "old.txt"
        path.write_text("TEST_PUBLICATION_DENIED\n")
        self.git("add", ".")
        self.git("commit", "-qm", "Synthetic old content")
        self.source = self.git("rev-parse", "HEAD").decode().strip()
        path.unlink()
        self.freeze()
        self.assertNotEqual(self.run_guard().returncode, 0)

    def test_metadata_only_is_also_guarded(self):
        result = self.run_guard(patch=False, metadata=b"title\0TEST_PUBLICATION_DENIED\0")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn(b"metadata", result.stderr)

    def test_opaque_and_credential_paths_are_held(self):
        for filename, data in (("opaque.bin", b"\x00\xff"),
                               (".env", b"example=value\n")):
            with self.subTest(filename=filename):
                path = self.repo / filename
                path.write_bytes(data)
                self.freeze()
                self.assertNotEqual(self.run_guard().returncode, 0)
                path.unlink()

    def test_scanner_failure_and_version_mismatch_are_closed(self):
        for extra in ({"TEST_SCANNER_ERROR": "yes"},
                      {"TEST_SCANNER_VERSION": "0.0.0"},
                      {"TEST_SCANNER_SILENT": "yes"},
                      {"PATH": str(self.directory / "absent")}):
            with self.subTest(extra=extra):
                result = self.run_guard(patch=False, **extra)
                self.assertNotEqual(result.returncode, 0)
                self.assertNotIn(b"synthetic raw scanner diagnostic", result.stderr)

    def test_project_home_path_is_blocked_independently_of_scanner(self):
        # Construct the synthetic path at runtime so the fixture source is safe.
        path = b"/" + b"Users/" + b"fixture-owner/" + b"private.txt"
        result = self.run_guard(patch=False, metadata=path + b"\0")
        self.assertNotEqual(result.returncode, 0)
        self.assertNotIn(path, result.stderr)
        self.assertIn(b"Local home path", result.stderr)

    def test_silent_scanner_fails_even_for_clean_candidate(self):
        result = self.run_guard(patch=False, TEST_SCANNER_SILENT="yes")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn(b"self-test failed", result.stderr)

    def test_bad_framing_is_closed(self):
        self.assertNotEqual(self.run_guard(patch=False, metadata=b"unframed").returncode, 0)


if __name__ == "__main__":
    unittest.main()
