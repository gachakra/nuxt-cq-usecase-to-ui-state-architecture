import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { collectCodexUsage, sessionIdentity } from '../lib/codex-session-usage.mjs';
import { parseArgs } from '../codex-metrics.mjs';

const usage = (input, output = 1) => ({
  input_tokens: input, cached_input_tokens: Math.floor(input / 2),
  output_tokens: output, reasoning_output_tokens: 1,
});
const event = (timestamp, ordinal, input, output = 1) => ({
  timestamp, ordinal, type: 'event_msg',
  payload: { type: 'token_count', info: { total_token_usage: usage(input, output) } },
});
const fixture = async (run) => {
  const root = mkdtempSync(join(tmpdir(), 'codex-session-usage-'));
  try {
    const sessions = join(root, 'sessions', '2026', '10', '24');
    const archived = join(root, 'archived_sessions');
    const repo = join(root, 'project');
    mkdirSync(sessions, { recursive: true });
    mkdirSync(archived, { recursive: true });
    mkdirSync(repo);
    const put = (name, records, archive = false) => writeFileSync(
      join(archive ? archived : sessions, 'rollout-' + name + '.jsonl'),
      records.map((row) => JSON.stringify(row)).join('\n') + '\n',
    );
    await run({ root, repo, put });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
};

test('Codex source metadata identifies parent and role without guessing', () => {
  const meta = sessionIdentity({
    id: 'child', session_id: 'root', thread_source: 'subagent',
    source: { subagent: { thread_spawn: {
      parent_thread_id: 'root', agent_role: 'reviewer', agent_nickname: 'Atlas',
    } } },
  });
  assert.equal(meta.id, 'child');
  assert.equal(meta.root_session_id, 'root');
  assert.equal(meta.parent_thread_id, 'root');
  assert.equal(meta.kind, 'subagent');
  assert.equal(meta.role, 'reviewer');
  assert.equal(meta.nickname, 'Atlas');
  assert.equal(sessionIdentity({ id: 'independent' }).role, null);
  assert.equal(sessionIdentity({ id: 'fork', forked_from_id: 'root' }).kind, 'fork');
});

test('explicit root and subagent aggregate correctly, without inherited transcript counts', async () => {
  await fixture(async ({ root, repo, put }) => {
    const before = '2026-10-24T14:59:00Z'; // JST 10/24 23:59
    const after = '2026-10-24T15:01:00Z'; // JST 10/25 00:01
    put('root', [
      { type: 'session_meta', payload: { id: 'root', session_id: 'root', cwd: repo } },
      event(before, 0, 20, 2),
      event(after, 1, 50, 4),
    ]);
    const child = [
      { type: 'session_meta', payload: {
        id: 'child', session_id: 'root', parent_thread_id: 'root', cwd: repo,
        thread_source: 'subagent', agent_role: 'developer', subagent_history_start_ordinal: 2,
      } },
      event(before, 0, 50, 4), // inherited cumulative snapshot; should not count
      event(after, 2, 80, 6), // delta 30 / 2
    ];
    put('child', child);
    put('duplicate', child, true); // one child is not twice counted
    const result = await collectCodexUsage({
      codexHome: root, repoDirectories: [repo], since: '2026-10-20',
      timezone: 'Asia/Tokyo', cutoverAt: '2026-10-25T00:00:00+09:00',
    });
    assert.equal(result.matched_sessions, 2);
    assert.equal(result.duplicate_session_files, 1);
    assert.equal(result.skipped_inherited_events, 1);
    assert.equal(result.total.input_tokens, 80);
    assert.equal(result.total.output_tokens, 6);
    assert.equal(result.by_day['2026-10-24'].input_tokens, 80);
    assert.equal(result.by_local_day['2026-10-24'].input_tokens, 20);
    assert.equal(result.by_local_day['2026-10-25'].input_tokens, 60);
    assert.equal(result.comparison.baseline.total.input_tokens, 20);
    assert.equal(result.comparison.pilot.total.input_tokens, 60);
    assert.equal(result.comparison.pilot.observed_roots, 1);
    assert.equal(result.comparison.pilot.observed_subagents, 1);
    assert.equal(result.root_groups.length, 1);
    assert.equal(result.root_groups[0].total.input_tokens, 80);
    assert.equal(result.root_groups[0].roles.developer.input_tokens, 30);
    assert.equal(result.root_groups[0].unknown_roles, 1); // do not invent Coordinator role
  });
});

test('forks and unknown roles retain uncertainty instead of inventing attribution', async () => {
  await fixture(async ({ root, repo, put }) => {
    put('fork', [
      { type: 'session_meta', payload: {
        id: 'fork', session_id: 'root', cwd: repo, forked_from_id: 'root',
      } },
      event('2026-10-25T12:00:00Z', 1, 10),
    ]);
    const result = await collectCodexUsage({
      codexHome: root, repoDirectories: [repo], since: '2026-10-20',
    });
    assert.equal(result.sessions[0].kind, 'fork');
    assert.equal(result.sessions[0].role, null);
    assert.equal(result.sessions[0].inherited_history_possible, true);
  });
});

test('offset-aware cutover and timezone arguments are validated', () => {
  assert.equal(parseArgs(['--cutover-at', '2026-10-25T09:00:00+09:00',
    '--timezone', 'Asia/Tokyo']).cutoverAt, '2026-10-25T09:00:00+09:00');
  assert.throws(() => parseArgs(['--cutover-at', '2026-10-25']));
  assert.throws(() => parseArgs(['--cutover-at', '2026-10-25T09:00:00']));
  assert.throws(() => parseArgs(['--timezone', 'Moon/Base']));
});
