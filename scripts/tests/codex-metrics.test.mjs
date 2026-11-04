import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import {
  collectCodexUsage, isInProject, parseArgs, summarizeIncompletePullRequest,
  summarizePhases, summarizePullRequest, tokenDelta,
} from '../codex-metrics.mjs';

test('session snapshots: repeated totals do not double count; cached and reasoning are subsets', () => {
  const first = { input_tokens: 100, cached_input_tokens: 70, output_tokens: 20, reasoning_output_tokens: 5 };
  const second = { input_tokens: 160, cached_input_tokens: 115, output_tokens: 32, reasoning_output_tokens: 11 };
  assert.deepEqual(tokenDelta(null, first), first);
  assert.deepEqual(tokenDelta(first, first), {
      input_tokens: 0, cached_input_tokens: 0, output_tokens: 0, reasoning_output_tokens: 0,
  });
  assert.deepEqual(tokenDelta(first, second), {
      input_tokens: 60, cached_input_tokens: 45, output_tokens: 12, reasoning_output_tokens: 6,
  });
  assert.equal(tokenDelta(first, undefined), null);
});

test('only project sessions count, and usage is assigned by event date', async () => {
  const root = mkdtempSync(join(tmpdir(), 'codex-metrics-'));
  const repoDir = join(root, 'repo');
  try {
    mkdirSync(join(
        root,
        'sessions',
        '2026',
        '10',
        '01'
    ), { recursive: true });
    mkdirSync(repoDir);
    const location = join(
        root,
        'sessions',
        '2026',
        '10',
        '01',
        'rollout-test.jsonl'
    );
    const total = (
        input,
        cached,
        output
    ) => ({
        type:    'event_msg',
        payload: {
            type: 'token_count', info: {
                total_token_usage: {
                    input_tokens:  input, cached_input_tokens: cached,
                    output_tokens: output, reasoning_output_tokens: 1,
                }
            }
        },
    });
    const records = [
      { type: 'session_meta', payload: { id: 'one', cwd: repoDir } },
      {
          ...total(
              30,
              10,
              5
          ), timestamp: '2026-10-01T10:00:00Z'
      },
      {
          ...total(
              30,
              10,
              5
          ), timestamp: '2026-10-01T10:00:01Z'
      },
      {
          ...total(
              45,
              20,
              7
          ), timestamp: '2026-10-02T10:00:00Z'
      },
      { type: 'event_msg', payload: { type: 'token_count', info: null } },
    ];
    writeFileSync(location, records
        .map((record) => JSON.stringify(record))
        .join('\n'));
    writeFileSync(join(
        root,
        'sessions',
        '2026',
        '10',
        '01',
        'rollout-other.jsonl'
    ),
    [JSON.stringify({ type: 'session_meta', payload: { cwd: join(root, 'another-repo') } }),
      JSON.stringify({
          ...total(
              10_000,
              9_000,
              1_000
          ), timestamp: '2026-10-02T00:00:00Z'
      })].join('\n'));
    const result = await collectCodexUsage({ codexHome: root, repoDirectories: [repoDir], since: '2026-10-02' });
    assert.equal(result.matched_sessions, 1);
    assert.equal(result.total.input_tokens, 15);
    assert.equal(result.total.cached_input_tokens, 10);
    assert.equal(result.total.output_tokens, 2);
    assert.equal(result.by_day['2026-10-01'], undefined);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('project path boundary does not accept same-prefix sibling', () => {
  assert.equal(isInProject('/work/repo/src', ['/work/repo']), true);
  assert.equal(isInProject('/work/repo-not-mine', ['/work/repo']), false);
  assert.equal(isInProject(undefined, ['/work/repo']), false);
});

test('GitHub metrics count human comments, reviews and commits after review', () => {
  const pr = {
      number:     10, title: 'feature', html_url: 'https://github.com/o/r/pull/10',
      created_at: '2026-10-05T10:00:00Z', merged_at: '2026-10-07T10:00:00Z'
  };
  const reviews = [{
      submitted_at: '2026-10-06T08:00:00Z', state: 'COMMENTED',
      user:         { login: 'gachakra-cdx-review[bot]', type: 'Bot' }
  }];
  const comments = [{ user: { login: 'gachakra', type: 'User' } },
    { user: { login: 'gachakra-cdx-develop[bot]', type: 'Bot' } }];
  const commits = [{ commit: { committer: { date: '2026-10-05T11:00:00Z' } } },
    { commit: { committer: { date: '2026-10-06T09:00:00Z' } } }];
  const runs = [{ pull_requests: [{ number: 10 }], conclusion: 'failure', status: 'completed' }];
  const row = summarizePullRequest({ pr, reviews, comments, commits, runs, cutover: '2026-10-06' });
  assert.equal(row.phase, 'baseline');
  assert.equal(row.elapsed_to_merge_hours, 48);
  assert.equal(row.review_submissions, 1);
  assert.equal(row.commits_after_first_review, 1);
  assert.equal(row.human_comments, 1);
  assert.equal(row.bot_activity.reviewer, 1);
  assert.equal(row.ci_failed_runs, 1);
  assert.equal(summarizePhases([row]).baseline.median_elapsed_to_merge_hours, 48);
});


test('historical Dev and current Develop actors retain the same analytics role', () => {
  const comments = ['gachakra-cdx-dev[bot]', 'gachakra-cdx-develop[bot]']
      .map((login) => ({ user: { login, type: 'Bot' } }));
  const row = summarizePullRequest({
      pr: { number: 55 }, reviews: [], comments, commits: [], runs: [], cutover: '2026-10-26',
  });
  assert.equal(row.bot_activity.developer, 2);
  assert.equal(row.human_comments, 0);
});

test('phase median is correct for zero, odd and even merged PR counts', () => {
  const record = (hours) => ({
      phase:              'pilot', merged: true, elapsed_to_merge_hours: hours,
      review_submissions: 0, commits_after_first_review: 0, human_comments: 0, ci_failed_runs: 0,
  });
  assert.equal(summarizePhases([]).pilot.median_elapsed_to_merge_hours, null);
  assert.equal(summarizePhases([record(5)]).pilot.median_elapsed_to_merge_hours, 5);
  assert.equal(summarizePhases([record(10), record(2)]).pilot.median_elapsed_to_merge_hours, 6);
  assert.equal(summarizePhases([record(8), record(2), record(4)]).pilot.median_elapsed_to_merge_hours, 4);
  assert.equal(summarizePhases([record(10), record(2), record(4), record(6)]).pilot.median_elapsed_to_merge_hours, 5);
});

test('phase CI metrics preserve unknown values instead of reporting zero failures', () => {
  const row = (failures) => ({
      phase:              'baseline', merged: false, elapsed_to_merge_hours: null,
      review_submissions: 0, commits_after_first_review: 0, human_comments: 0,
      ci_failed_runs:     failures,
  });
  assert.equal(summarizePhases([row(0)]).baseline.failed_ci_runs, 0);
  assert.equal(summarizePhases([row(2), row(1)]).baseline.failed_ci_runs, 3);
  assert.equal(summarizePhases([row(null)]).baseline.failed_ci_runs, null);
  assert.equal(summarizePhases([row(0), row(null)]).baseline.failed_ci_runs, null);
  assert.equal(summarizePhases([]).baseline.failed_ci_runs, 0);
});

test('invalid limit/date is rejected; local-only requires no GitHub connection', () => {
  assert.throws(() => parseArgs(['--limit', 'not-a-number']));
  assert.throws(() => parseArgs(['--since', 'today']));
  assert.equal(parseArgs(['--local-only']).localOnly, true);
});

test('incomplete detail fetch retains known merged lifecycle and median sample count', () => {
  const first = {
      number:     1, title: 'one',
      created_at: '2026-10-20T00:00:00Z', merged_at: '2026-10-24T00:00:00Z'
  };
  const second = {
      number:     2, title: 'two',
      created_at: '2026-10-20T00:00:00Z', merged_at: '2026-10-21T00:00:00Z'
  };
  const failure = summarizeIncompletePullRequest(first, '2026-10-20');
  const success = summarizePullRequest({
      pr:      second, reviews: [], comments: [], commits: [], runs: [],
      cutover: '2026-10-20',
  });
  assert.equal(failure.incomplete, true);
  assert.equal(failure.created_at, first.created_at);
  assert.equal(failure.merged, true);
  assert.equal(failure.elapsed_to_merge_hours, 96);
  assert.equal(failure.review_submissions, null);
  const phase = summarizePhases([failure, success]).pilot;
  assert.equal(phase.merged_prs, 2);
  assert.equal(phase.elapsed_to_merge_sample_count, 2);
  assert.equal(phase.median_elapsed_to_merge_hours, 60);
  assert.equal(phase.review_submissions, null);

  // Merge is known even when the timestamp is absent/invalid.
  const absentDate = summarizeIncompletePullRequest({
      number: 3, merged_at: '2026-10-25T00:00:00Z', created_at: null,
  }, '2026-10-20');
  const withUnknown = summarizePhases([failure, success, absentDate]).pilot;
  assert.equal(withUnknown.merged_prs, 3);
  assert.equal(withUnknown.elapsed_to_merge_sample_count, 2);
  assert.equal(withUnknown.median_elapsed_to_merge_hours, 60);
});

test('real CLI preserves known merge stats after a detail failure and a 403 stop', () => {
  const root = mkdtempSync(join(tmpdir(), 'codex-gh-partial-'));
  try {
    mkdirSync(join(root, 'codex'));
    mkdirSync(join(root, 'repo'));
    const gh = join(root, 'gh');
    const fakeGh = String.raw`#!/usr/bin/env node
const endpoint = process.argv.at(-1);
const prs = [
  { number: 1, title: 'first',
    created_at: '2026-10-20T00:00:00Z',
    merged_at: '2026-10-24T00:00:00Z' },
  { number: 2, title: 'second',
    created_at: '2026-10-20T00:00:00Z',
    merged_at: '2026-10-21T00:00:00Z' },
];
if (endpoint.includes('/pulls?')) {
  process.stdout.write(JSON.stringify([prs]));
} else if (endpoint.includes('/actions/runs?')) {
  process.stdout.write(JSON.stringify([[{ workflow_runs: [] }]]));
} else if (endpoint.includes('/pulls/1/reviews?')) {
  process.stderr.write('HTTP ' + process.env.FAKE_STATUS);
  process.exitCode = 1;
} else if (['/reviews?', '/comments?', '/commits?'].some((suffix) => endpoint.includes(suffix))) {
  process.stdout.write('[[]]');
} else {
  process.stderr.write('Unexpected endpoint: ' + endpoint);
  process.exitCode = 2;
}
`;
    writeFileSync(gh, fakeGh);
    chmodSync(gh, 0o755);
    for (const status of ['404', '403']) {
      const run = spawnSync(
          process.execPath,
          [
            fileURLToPath(new URL('../codex-metrics.mjs', import.meta.url)),
            '--repo-dir', join(root, 'repo'), '--codex-home', join(root, 'codex'),
            '--repo', 'fixture/demo', '--since', '2026-10-20',
            '--limit', '2', '--cutover', '2026-10-20', '--json',
          ],
          {
              cwd: join(root, 'repo'), encoding: 'utf8',
              env:                               { ...process.env, PATH: root + ':' + process.env.PATH, FAKE_STATUS: status },
              timeout:                           30_000,
          }
      );
      assert.equal(
          run.status,
          0,
          run.stderr
      );
      const report = JSON.parse(run.stdout);
      const phase = report.github.phases.pilot;
      assert.equal(phase.prs, 2);
      assert.equal(phase.merged_prs, 2);
      assert.equal(phase.elapsed_to_merge_sample_count, 2);
      assert.equal(phase.median_elapsed_to_merge_hours, 60);
      assert.equal(phase.review_submissions, null);
      assert.equal(report.github.prs[0].elapsed_to_merge_hours, 96);
      assert.equal(report.github.prs[1].elapsed_to_merge_hours, 24);
      assert.equal(report.github.failed_prs.length, status === '403' ? 2 : 1);
      assert.equal(report.github.prs[0].incomplete, true);
      assert.equal(report.github.prs[1].incomplete, status === '403' ? true : undefined);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
