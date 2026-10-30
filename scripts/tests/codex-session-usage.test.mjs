import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { collectCodexUsage, sessionIdentity } from '../lib/codex-session-usage.mjs';
import { parseArgs } from '../codex-metrics.mjs';

const usage = (input, output = 1) => ({
    input_tokens:  input, cached_input_tokens: Math.floor(input / 2),
    output_tokens: output, reasoning_output_tokens: 1,
});
const event = (
    timestamp,
    ordinal,
    input,
    output = 1
) => ({
    timestamp, ordinal, type: 'event_msg',
    payload:                  { type: 'token_count', info: { total_token_usage: usage(input, output) } },
});
const fixture = async (run) => {
  const root = mkdtempSync(join(tmpdir(), 'codex-session-usage-'));
  try {
    const sessions = join(
        root,
        'sessions',
        '2026',
        '10',
        '24'
    );
    const archived = join(root, 'archived_sessions');
    const repo = join(root, 'project');
    mkdirSync(sessions, { recursive: true });
    mkdirSync(archived, { recursive: true });
    mkdirSync(repo);
    const put = (
        name,
        records,
        archive = false
    ) => writeFileSync(
        join(archive ? archived : sessions, 'rollout-' + name + '.jsonl'),
        records
            .map((row) => JSON.stringify(row))
            .join('\n') + '\n',
    );
    await run({ root, repo, put });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
};

test('Codex source metadata identifies parent and role without guessing', () => {
  const meta = sessionIdentity({
      id:     'child', session_id: 'root', thread_source: 'subagent',
      source: {
          subagent: {
              thread_spawn: {
                  parent_thread_id: 'root', agent_role: 'reviewer', agent_nickname: 'Atlas',
              }
          }
      },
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
      event(
          before,
          0,
          20,
          2
      ),
      event(
          after,
          1,
          50,
          4
      ),
    ]);
    const child = [
      {
          type: 'session_meta', payload: {
              id:            'child', session_id: 'root', parent_thread_id: 'root', cwd: repo,
              thread_source: 'subagent', agent_role: 'developer', subagent_history_start_ordinal: 2,
          }
      },
      event(
          before,
          0,
          50,
          4
      ), // inherited cumulative snapshot; should not count
      event(
          after,
          2,
          80,
          6
      ), // delta 30 / 2
    ];
    put('child', child);
    put(
        'duplicate',
        child,
        true
    ); // one child is not twice counted
    const result = await collectCodexUsage({
        codexHome: root, repoDirectories: [repo], since: '2026-10-20',
        timezone:  'Asia/Tokyo', cutoverAt: '2026-10-25T00:00:00+09:00',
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
    assert.deepEqual(result.activity.by_hour.map(({ total }) => total.input_tokens), [20, 60]);
    assert.equal(result.activity.total.input_tokens, result.total.input_tokens);
    assert.equal(result.activity.observed_active_bucket_count, 2);
    assert.equal(result.activity.observed_active_minutes, 10);
    assert.equal(result.activity.peak_observed_sessions_in_bucket, 2);
    assert.equal(result.activity.by_5minute_bucket[1].by_kind.subagent.input_tokens, 30);
    assert.equal(result.activity.by_5minute_bucket[1].observed_sessions, 2);
    assert.equal(result.activity.by_5minute_bucket[1].by_root.length, 1);
    assert.equal(result.activity.by_5minute_bucket[1].by_root[0].root_session_id, 'root');
    assert.equal(result.activity.by_5minute_bucket[1].by_root[0].total.input_tokens, 60);
    assert.deepEqual(result.activity.by_5minute_bucket[1].by_root[0].sessions.map((s) => s.id).sort(),
        ['child', 'root']);
  });
});

test('forks and unknown roles retain uncertainty instead of inventing attribution', async () => {
  await fixture(async ({ root, repo, put }) => {
    put('fork', [
      {
          type: 'session_meta', payload: {
              id: 'fork', session_id: 'root', cwd: repo, forked_from_id: 'root',
          }
      },
      event(
          '2026-10-25T12:00:00Z',
          1,
          10
      ),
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

test('missing root ID resolves grandchild through observed parent chain, not immediate parent', async () => {
  await fixture(async ({ root, repo, put }) => {
    const at = '2026-10-25T12:00:00Z';
    // Intentionally place children before parents in the rollout scan order.
    const cases = [
      ['a-grandchild', { id: 'C', parent_thread_id: 'B', thread_source: 'subagent' }, 30],
      ['b-child', { id: 'B', parent_thread_id: 'A', thread_source: 'subagent' }, 20],
      ['c-root', { id: 'A' }, 10],
      ['d-orphan', { id: 'orphan', thread_source: 'subagent' }, 40],
      ['e-missing', { id: 'missing', parent_thread_id: 'unseen' }, 50],
      ['f-cycle-first', { id: 'cycle-first', parent_thread_id: 'cycle-second' }, 60],
      ['g-cycle-second', { id: 'cycle-second', parent_thread_id: 'cycle-first' }, 70],
    ];
    for (const [name, metadata, input] of cases) {
      put(name, [
        { type: 'session_meta', payload: { ...metadata, cwd: repo } },
        event(
            at,
            1,
            input
        ),
      ]);
    }
    const result = await collectCodexUsage({
        codexHome: root, repoDirectories: [repo], since: '2026-10-20',
        cutoverAt: '2026-10-25T00:00:00+09:00',
    });
    const byId = Object.fromEntries(result.sessions.map((item) => [item.id, item]));
    for (const id of ['A', 'B', 'C']) assert.equal(byId[id].root_session_id, 'A');
    for (const id of ['orphan', 'missing', 'cycle-first', 'cycle-second']) {
      assert.equal(byId[id].root_session_id, null);
    }
    assert.equal(result.root_groups.length, 1);
    assert.equal(result.root_groups[0].total.input_tokens, 60);
    assert.deepEqual(result.root_groups[0].sessions.sort(), ['A', 'B', 'C']);
    assert.equal(result.unattributed.total.input_tokens, 220);
    assert.equal(result.unattributed.sessions.length, 4);
    assert.equal(result.total.input_tokens, 280);
    const pilot = result.comparison.pilot;
    assert.equal(pilot.total.input_tokens, 280);
    assert.equal(pilot.attributed_root_total.input_tokens, 60);
    assert.equal(pilot.observed_roots, 1);
    assert.equal(pilot.unknown_lineage, 4);
    assert.equal(pilot.tokens_per_observed_root.input_tokens, 60);
    const activityBucket = result.activity.by_5minute_bucket[0];
    assert.equal(activityBucket.by_root.length, 2);
    const attributed = activityBucket.by_root.find((group) => group.root_session_id === 'A');
    const unattributed = activityBucket.by_root.find((group) => group.root_session_id === null);
    assert.equal(attributed.total.input_tokens, 60);
    assert.equal(unattributed.total.input_tokens, 220);
    assert.deepEqual(attributed.sessions.map((s) => s.id).sort(), ['A', 'B', 'C']);
    assert.equal(unattributed.sessions.length, 4);
    assert.equal(attributed.total.input_tokens + unattributed.total.input_tokens,
        activityBucket.total.input_tokens);
  });
});

test('an unresolved-only phase has no root denominator or average', async () => {
  await fixture(async ({ root, repo, put }) => {
    put('orphan', [
      {
          type: 'session_meta', payload: {
              id:            'orphan', cwd: repo,
              thread_source: 'subagent'
          }
      },
      event(
          '2026-10-25T12:00:00Z',
          1,
          75
      ),
    ]);
    const result = await collectCodexUsage({
        codexHome: root, repoDirectories: [repo], since: '2026-10-20',
        cutoverAt: '2026-10-25T00:00:00+09:00',
    });
    assert.equal(result.root_groups.length, 0);
    assert.equal(result.comparison.pilot.observed_roots, 0);
    assert.equal(result.comparison.pilot.unknown_lineage, 1);
    assert.equal(result.comparison.pilot.tokens_per_observed_root, null);
    assert.equal(result.comparison.pilot.total.input_tokens, 75);
  });
});
