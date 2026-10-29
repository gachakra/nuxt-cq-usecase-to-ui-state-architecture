"""Regression checks for local-only A-G Document Read Trace extraction.

No real user session logs, IDs, credentials, or network access.
Run: python3 -m unittest discover -s tests/scripts -p 'test_codex_pr72_document_read_trace.py'
"""
from __future__ import annotations

import importlib.util
import json
import subprocess
import sys
import tempfile
import unittest
import zipfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

SOURCE = Path(__file__).resolve().parents[2] / 'scripts' / 'codex_pr72_document_read_trace.py'
spec = importlib.util.spec_from_file_location('codex_pr72_document_read_trace', SOURCE)
assert spec and spec.loader
trace = importlib.util.module_from_spec(spec)
spec.loader.exec_module(trace)


class DocumentReadTraceTests(unittest.TestCase):
    def test_text_output_envelopes(self):
        value = {'content': [{'text': 'hello'}, {'output': {'stdout': 'world'}}]}
        self.assertEqual(trace.result_text(value), 'hello\nworld')
        self.assertEqual(trace.result_text({'ignored': 'secret'}), '')

    def test_document_paths_and_output_in_synthetic_jsonl(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / 'rollout-demo.jsonl'
            rows = [
                {'type': 'session_meta', 'payload': {'subagent_history_start_ordinal': 12}},
                {'type': 'response_item', 'timestamp': '2026-10-28T10:00:00Z', 'ordinal': 5,
                 'payload': {'type': 'function_call', 'name': 'exec_command', 'call_id': 'earlier',
                             'arguments': json.dumps({'cmd': 'cat AGENTS.md docs/agent/architecture-rules.md'})}},
                {'type': 'response_item', 'payload': {'type': 'function_call_output', 'call_id': 'earlier',
                             'output': {'content': [{'text': 'output truncated'}]}}},
                {'type': 'response_item', 'timestamp': '2026-10-28T10:00:03Z', 'ordinal': 13,
                 'payload': {'type': 'function_call', 'name': 'exec_command', 'call_id': 'later',
                             'arguments': json.dumps({'cmd': "sed -n '1,80p' docs/agent/presentation-rules.md"})}},
                {'type': 'response_item', 'payload': {'type': 'function_call_output', 'call_id': 'later',
                             'output': [{'text': 'A real sample, not a session id or command'}]}},
                {'type': 'response_item', 'timestamp': '2026-10-28T10:00:04Z', 'ordinal': 14,
                 'payload': {'type': 'function_call', 'name': 'exec_command', 'call_id': 'search',
                             'arguments': json.dumps({'cmd': 'rg Present docs/agent/framework-rules.md'})}},
                {'type': 'response_item', 'payload': {'type': 'function_call_output', 'call_id': 'search',
                             'output': 'No results'}},
            ]
            path.write_text(''.join(json.dumps(x) + '\n' for x in rows), encoding='utf-8')
            events, invalid = trace.read_trace(path, 'A', 'A-child1')
            self.assertEqual(invalid, 0)
            self.assertEqual(len(events), 3)
            self.assertTrue(events[0]['inherited_by_ordinal'])
            self.assertTrue(events[0]['result_truncated'])
            self.assertFalse(events[1]['inherited_by_ordinal'])
            self.assertEqual(events[1]['requested_range_hint'], '1-80')
            self.assertEqual(events[1]['result_character_count'], 42)
            self.assertEqual(events[2]['classification'], 'search/partial')
            serialized = json.dumps(events)
            self.assertNotIn('A real sample', serialized)
            self.assertNotIn('cat AGENTS.md', serialized)
            self.assertNotIn('earlier', serialized)

    def test_missing_tool_result_does_not_fake_success(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / 'rollout-demo.jsonl'
            line = {'type': 'response_item', 'timestamp': '2026-10-28T10:00:00Z',
                    'payload': {'type': 'function_call', 'name': 'exec_command', 'call_id': 'missing',
                                'arguments': json.dumps({'cmd': 'cat docs/agent/framework-rules.md'})}}
            path.write_text(json.dumps(line) + '\n', encoding='utf-8')
            events, _ = trace.read_trace(path, 'B', 'B-root')
            self.assertFalse(events[0]['result_observed'])
            self.assertIsNone(events[0]['result_character_count'])
            self.assertIsNone(events[0]['result_truncated'])

    def test_snapshot_selection(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / 'snapshots.zip'
            with zipfile.ZipFile(path, 'w') as archive:
                for name in {n for _, before, after in trace.TRIALS for n in (before, after)}:
                    ids = ['existing', 'trial-A'] if name == '01-after-old.json' else ['existing']
                    archive.writestr(name, json.dumps({
                        'generated_at': '2026-10-28T12:02:00Z' if name == '01-after-old.json' else '2026-10-28T09:59:00Z',
                        'codex': {'sessions': [{'id': sid, 'kind': 'root'} for sid in ids]},
                    }))
            with zipfile.ZipFile(path) as archive:
                result = trace.get_trials(archive)
            self.assertEqual([s['id'] for s in result['A']], ['trial-A'])
            self.assertEqual(result['B'], [])

    def test_cli_synthetic_no_raw_ids(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            snap = root / 'snapshots.zip'
            with zipfile.ZipFile(snap, 'w') as archive:
                for name in {n for _, before, after in trace.TRIALS for n in (before, after)}:
                    sessions = ([{'id': '123e4567-e89b-12d3-a456-426614174000', 'kind': 'root'}]
                                if name == '01-after-old.json' else [])
                    archive.writestr(name, json.dumps({
                        'generated_at': '2026-10-28T12:01:00Z' if name == '01-after-old.json' else '2026-10-28T11:59:00Z',
                        'codex': {'sessions': sessions},
                    }))
            folder = root / 'codex' / 'sessions' / '2026' / '10' / '28'
            folder.mkdir(parents=True)
            rollout = folder / 'rollout-2026-10-28T00-00-00-123e4567-e89b-12d3-a456-426614174000.jsonl'
            markers = ['PrivateMarker_123', 'SecretCommand_ABC']
            messages = [
                {'type': 'response_item', 'timestamp': '2026-10-28T12:00:00Z',
                 'payload': {'type': 'function_call', 'name': 'exec_command', 'call_id': 'test',
                             'arguments': json.dumps({'cmd': 'cat AGENTS.md # ' + markers[1]})}},
                {'type': 'response_item', 'timestamp': '2026-10-28T12:00:01Z',
                 'payload': {'type': 'function_call_output', 'call_id': 'test',
                             'output': {'text': markers[0]}}},
            ]
            rollout.write_text('\n'.join(json.dumps(x) for x in messages) + '\n', encoding='utf-8')
            out = root / 'result.json'
            command = [sys.executable, str(SOURCE), '--snapshots', str(snap),
                       '--codex-home', str(root / 'codex'), '--output', str(out)]
            result = subprocess.run(command, check=True, text=True, capture_output=True)
            report = json.loads(out.read_text(encoding='utf-8'))
            self.assertEqual(len(report['events']), 1)
            self.assertEqual(report['trials']['A']['found_logs'], 1)
            exported = out.read_text(encoding='utf-8')
            self.assertIn('Saved:', result.stdout)
            for private in [*markers, '123e4567-e89b-12d3-a456-426614174000', str(root)]:
                self.assertNotIn(private, exported)


    def test_resuming_session_after_capture_does_not_extend_document_trace(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            snapshot = root / 'snapshots.zip'
            codex_home = root / 'codex'
            sid = '123e4567-e89b-12d3-a456-426614174111'
            start = datetime(2026, 10, 28, 10, 0, tzinfo=timezone.utc)
            with zipfile.ZipFile(snapshot, 'w') as archive:
                for name in {n for _, before, after in trace.TRIALS for n in (before, after)}:
                    after_old = name == '01-after-old.json'
                    data = {
                        'generated_at': (start + timedelta(minutes=2 if after_old else -1)).isoformat(),
                        'codex': {'sessions': [{'id': sid, 'kind': 'root'}] if after_old else []},
                    }
                    archive.writestr(name, json.dumps(data))
            directory = codex_home / 'sessions'
            directory.mkdir(parents=True)
            logfile = directory / ('rollout-2026-10-28T10-00-00-' + sid + '.jsonl')

            def call(time, call_id, command):
                return {
                    'type': 'response_item', 'timestamp': time,
                    'payload': {'type': 'function_call', 'name': 'exec_command',
                                'call_id': call_id, 'arguments': json.dumps({'cmd': command})},
                }

            def result(time, call_id, output):
                return {
                    'type': 'response_item', 'timestamp': time,
                    'payload': {'type': 'function_call_output', 'call_id': call_id,
                                'output': {'text': output}},
                }

            initial = [
                # Earlier than first usage; should still be in the collector window.
                call('2026-10-28T10:00:00Z', 'first', 'cat docs/agent/architecture-rules.md'),
                result('2026-10-28T10:00:15Z', 'first', 'Owner document returned'),
            ]
            logfile.write_text(''.join(json.dumps(row) + '\n' for row in initial), encoding='utf-8')

            def run():
                output = root / 'trace.json'
                subprocess.run([sys.executable, str(SOURCE),
                                '--snapshots', str(snapshot),
                                '--codex-home', str(codex_home),
                                '--output', str(output)],
                               check=True, capture_output=True, text=True)
                return json.loads(output.read_text(encoding='utf-8'))

            first = run()
            with logfile.open('a', encoding='utf-8') as stream:
                for item in (
                    call('2026-10-28T10:20:00Z', 'late', 'cat docs/agent/framework-rules.md'),
                    result('2026-10-28T10:20:01Z', 'late', 'not part of the trial'),
                ):
                    stream.write(json.dumps(item) + '\n')
            second = run()
            self.assertEqual(first['events'], second['events'])
            self.assertEqual(first['trials']['A'], second['trials']['A'])
            self.assertEqual(second['trials']['A']['candidate_events'], 1)
            self.assertEqual(second['events'][0]['result_character_count'],
                             len('Owner document returned'))
            self.assertTrue(second['trials']['A']['window_valid'])

    def test_invalid_snapshot_bounds_skip_trial_without_fallback(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / 'snapshot.zip'
            with zipfile.ZipFile(path, 'w') as archive:
                for name in {n for _, before, after in trace.TRIALS for n in (before, after)}:
                    archive.writestr(name, json.dumps({
                        'generated_at': 'not a timestamp' if name == '01-after-old.json'
                        else '2026-10-28T10:00:00Z',
                        'codex': {'sessions': []},
                    }))
            with zipfile.ZipFile(path) as archive:
                windows = trace.trial_windows(archive)
            self.assertIsNone(windows['A'])
            self.assertIsNone(windows['B'])

    def test_tool_result_beyond_snapshot_end_is_not_applied(self):
        with tempfile.TemporaryDirectory() as temp:
            file = Path(temp) / 'rollout-demo.jsonl'
            rows = [
                {'type': 'response_item', 'timestamp': '2026-10-28T10:01:00Z',
                 'payload': {'type': 'function_call', 'name': 'exec_command',
                             'call_id': 'unfinished',
                             'arguments': json.dumps({'cmd': 'cat docs/agent/framework-rules.md'})}},
                {'type': 'response_item', 'timestamp': '2026-10-28T10:21:00Z',
                 'payload': {'type': 'function_call_output', 'call_id': 'unfinished',
                             'output': {'text': 'too late'}}},
            ]
            file.write_text(''.join(json.dumps(row) + '\n' for row in rows), encoding='utf-8')
            start = datetime(2026, 10, 28, 10, 0, tzinfo=timezone.utc)
            items, _ = trace.read_trace(file, 'A', 'A-root',
                                        start_at=start,
                                        end_at=start + timedelta(minutes=2))
            self.assertEqual(len(items), 1)
            self.assertFalse(items[0]['result_observed'])

if __name__ == '__main__':
    unittest.main()
