"""Dev Bot の credential-free dispatch と Workflow 内の更新制限を検証する。"""

import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest


REPOSITORY = Path(__file__).resolve().parents[2]
HELPER = REPOSITORY / "scripts/cdx-dev-pr.sh"
APPLY = REPOSITORY / "scripts/cdx-dev-pr-apply.sh"
BOT = "gachakra-cdx-dev[bot]"

FAKE_GH = '''#!/usr/bin/env python3
import json
import os
from pathlib import Path
import sys

args = sys.argv[1:]
with open(os.environ["TEST_CALLS"], "a") as output:
    output.write(json.dumps(args) + "\\n")
if args == ["auth", "status"] or args[:3] == ["workflow", "run", "cdx-dev.yml"]:
    sys.exit(0)
if args[:3] not in (["api", "--method", "GET"], ["api", "--method", "PATCH"]):
    sys.exit("Unexpected gh invocation")
snapshot = json.loads(Path(os.environ["TEST_SNAPSHOT"]).read_text())
if args[2] == "PATCH":
    for index, value in enumerate(args):
        if value == "--raw-field":
            key, content = args[index + 1].split("=", 1)
            snapshot[key] = content
print(json.dumps(snapshot))
'''


class DevPullRequestOperationsTest(unittest.TestCase):

    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="cdx-dev-pr-tests-")
        self.addCleanup(self.temporary.cleanup)
        self.directory = Path(self.temporary.name)
        self.calls_file = self.directory / "calls.jsonl"
        self.snapshot_file = self.directory / "snapshot.json"
        fake_gh = self.directory / "gh"
        fake_gh.write_text(FAKE_GH)
        fake_gh.chmod(0o755)
        self.snapshot = {
            "user": {"login": BOT},
            "merged": False,
            "state": "open",
            "title": "original",
            "html_url": "https://github.com/acme/demo/pull/20",
        }
        self.environment = os.environ.copy()
        for name in (
            "PR_OPERATION", "PR_NUMBER", "PR_TITLE", "APP_SLUG", "BRANCH_NAME", "BASE_BRANCH",
            "SOURCE_SHA", "COMMIT_MESSAGE", "PATCH_GZIP_BASE64", "CREATE_PULL_REQUEST", "PR_BODY",
            "COMMENT_PR_NUMBER", "COMMENT_BODY", "GH_TOKEN", "GITHUB_TOKEN",
        ):
            self.environment.pop(name, None)
        self.environment.update({
            "PATH": str(self.directory) + os.pathsep + self.environment["PATH"],
            "TEST_CALLS": str(self.calls_file),
            "TEST_SNAPSHOT": str(self.snapshot_file),
            "GH_REPO": "acme/demo",
            "APP_SLUG": "gachakra-cdx-dev",
            "PR_NUMBER": "20",
            "PR_TITLE": "",
        })

    def invoke(self, script, *args, env=None, stdin=""):
        self.snapshot_file.write_text(json.dumps(self.snapshot))
        self.calls_file.unlink(missing_ok=True)
        return subprocess.run(
            ["bash", str(script), *args],
            cwd=REPOSITORY,
            env={**self.environment, **(env or {})},
            input=stdin,
            text=True,
            capture_output=True,
        )

    def calls(self):
        if not self.calls_file.exists():
            return []
        return [json.loads(line) for line in self.calls_file.read_text().splitlines()]

    def test_helper_dispatches_only_expected_fields(self):
        title = 'literal "quotes" `backticks` $(unchanged)'
        for operation in ("update-title", "close", "reopen"):
            with self.subTest(operation=operation):
                args = [operation, "20", "--ref", "docs/execution-logging-design"]
                if operation == "update-title":
                    args.append(title)
                result = self.invoke(HELPER, *args)
                self.assertEqual(result.returncode, 0, result.stderr)
                expected = [
                    "workflow", "run", "cdx-dev.yml", "--ref", "docs/execution-logging-design",
                    "-f", "operation=" + operation, "-f", "pull_request_number=20",
                ]
                if operation == "update-title":
                    expected += ["-f", "pull_request_title=" + title]
                self.assertEqual(self.calls(), [["auth", "status"], expected])

    def test_helper_preserves_stdin_title(self):
        result = self.invoke(HELPER, "update-title", "20", stdin='Unicode 日本語 "title"\n')
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.calls()[-1][-1], 'pull_request_title=Unicode 日本語 "title"')

    def test_helper_rejects_extra_options_and_invalid_inputs_without_dispatch(self):
        for args in (
            ["close", "20", "--base", "main"], ["close", "20", "extra-title"],
            ["update-title", "20", "   "], ["close", "0"], ["close", "20/merge"],
            ["close", "20", "--ref"], ["close", "20", "--ref", "invalid..ref"],
        ):
            with self.subTest(args=args):
                result = self.invoke(HELPER, *args)
                self.assertNotEqual(result.returncode, 0)
                self.assertEqual(self.calls(), [])

    def test_unsupported_operations_are_rejected_in_helper_and_workflow(self):
        for operation in ("merge", "update-base", "update-body", "review", "api", ""):
            with self.subTest(operation=operation):
                for script, args, env in (
                    (HELPER, [operation, "20"], {}),
                    (APPLY, [], {"PR_OPERATION": operation}),
                ):
                    result = self.invoke(script, *args, env=env)
                    self.assertEqual(result.returncode, 64, result.stderr)
                    self.assertEqual(self.calls(), [])

    def test_bot_owned_operations_read_author_before_one_fixed_patch(self):
        title = 'literal $(unchanged) "title"'
        for operation, field in (
            ("update-title", "title=" + title), ("close", "state=closed"), ("reopen", "state=open"),
        ):
            with self.subTest(operation=operation):
                result = self.invoke(APPLY, env={
                    "PR_OPERATION": operation,
                    "PR_TITLE": title if operation == "update-title" else "",
                })
                self.assertEqual(result.returncode, 0, result.stderr)
                calls = self.calls()
                self.assertEqual(calls[0], ["api", "--method", "GET", "repos/acme/demo/pulls/20"])
                self.assertEqual(calls[1], [
                    "api", "--method", "PATCH", "repos/acme/demo/pulls/20", "--raw-field", field,
                    "--jq", "{url: .html_url, title: .title, state: .state, author: .user.login}",
                ])
                self.assertEqual(len(calls), 2)

    def test_human_or_other_bot_owned_prs_cannot_be_changed(self):
        for author in ("gachakra", "gachakra-cdx-review[bot]", "gachakra-cdx-dev", None):
            for operation in ("update-title", "close", "reopen"):
                with self.subTest(author=author, operation=operation):
                    self.snapshot["user"]["login"] = author
                    result = self.invoke(APPLY, env={
                        "PR_OPERATION": operation,
                        "PR_TITLE": "new title" if operation == "update-title" else "",
                    })
                    self.assertEqual(result.returncode, 65, result.stderr)
                    self.assertEqual(len(self.calls()), 1)
                    self.assertIn("Refusing to manage", result.stderr)

    def test_reopen_and_close_cannot_change_merged_prs(self):
        self.snapshot["merged"] = True
        for operation in ("close", "reopen"):
            with self.subTest(operation=operation):
                result = self.invoke(APPLY, env={"PR_OPERATION": operation})
                self.assertEqual(result.returncode, 65, result.stderr)
                self.assertEqual(len(self.calls()), 1)

    def test_unexpected_app_identity_is_rejected_before_reading_the_pr(self):
        result = self.invoke(APPLY, env={"PR_OPERATION": "close", "APP_SLUG": "gachakra-cdx-review"})
        self.assertEqual(result.returncode, 65, result.stderr)
        self.assertEqual(self.calls(), [])

    def test_workflow_rejects_unrelated_fields_and_missing_inputs_before_api_access(self):
        for env in (
            {"PR_BODY": "body"}, {"BASE_BRANCH": "feature/other"}, {"CREATE_PULL_REQUEST": "true"},
            {"BRANCH_NAME": "feature/other"}, {"SOURCE_SHA": "sha"}, {"COMMIT_MESSAGE": "message"},
            {"PATCH_GZIP_BASE64": "patch"}, {"COMMENT_PR_NUMBER": "19"}, {"COMMENT_BODY": "comment"},
            {"PR_TITLE": "title"}, {"PR_NUMBER": "20/merge"}, {"GH_REPO": "acme/demo/extra"},
        ):
            with self.subTest(env=env):
                result = self.invoke(APPLY, env={"PR_OPERATION": "close", **env})
                self.assertEqual(result.returncode, 64, result.stderr)
                self.assertEqual(self.calls(), [])

        result = self.invoke(APPLY, env={"PR_OPERATION": "update-title", "PR_TITLE": ""})
        self.assertEqual(result.returncode, 64)
        self.assertEqual(self.calls(), [])

    def test_validate_only_needs_no_app_credentials_and_makes_no_api_calls(self):
        result = self.invoke(APPLY, "--validate-only", env={"PR_OPERATION": "close", "APP_SLUG": ""})
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.calls(), [])


if __name__ == "__main__":
    unittest.main()
