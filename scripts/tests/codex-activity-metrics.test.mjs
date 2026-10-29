import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createActivityMetrics } from '../lib/codex-activity-metrics.mjs';

const delta = (
    input,
    cached = 0,
    output = 0
) => ({
    input_tokens:  input, cached_input_tokens: cached,
    output_tokens: output, reasoning_output_tokens: 0,
});
const root = { id: 'root', kind: 'root' };
const child = { id: 'child', kind: 'subagent' };
const another = { id: 'another', kind: 'subagent' };
const fork = { id: 'fork', kind: 'fork' };

test('same 5-minute bucket deduplicates session activity and counts union time', () => {
  const activity = createActivityMetrics('Asia/Tokyo');
  activity.add(
      '2026-10-26T12:00:10Z',
      root,
      delta(
          100,
          90,
          8
      )
  );
  activity.add(
      '2026-10-26T12:01:10Z',
      root,
      delta(
          50,
          45,
          2
      )
  );
  activity.add(
      '2026-10-26T12:02:10Z',
      child,
      delta(
          40,
          20,
          6
      )
  );
  activity.add(
      '2026-10-26T12:04:59Z',
      another,
      delta(
          10,
          0,
          1
      )
  );
  activity.add(
      '2026-10-26T12:04:59Z',
      child,
      delta(0)
  ); // repeated snapshot
  activity.add(
      '2026-10-26T12:05:00Z',
      root,
      delta(
          20,
          15,
          2
      )
  );
  const result = activity.finish();
  assert.equal(result.observed_active_bucket_count, 2);
  assert.equal(result.observed_active_minutes, 10);
  assert.equal(result.peak_observed_sessions_in_bucket, 3);
  assert.equal(result.peak_observed_subagent_sessions_in_bucket, 2);
  assert.equal(result.by_5minute_bucket[0].observed_root_sessions, 1);
  assert.equal(result.by_5minute_bucket[0].observed_subagent_sessions, 2);
  assert.equal(result.by_5minute_bucket[0].observed_sessions, 3);
  assert.equal(result.by_5minute_bucket[0].local_start, '2026-10-26T21:00');
  assert.equal(result.by_5minute_bucket[1].local_start, '2026-10-26T21:05');
  assert.equal(result.by_hour.length, 1);
  assert.equal(result.by_hour[0].observed_sessions, 3);
  assert.equal(result.total.input_tokens, 220);
  assert.equal(result.total.cached_input_tokens, 170);
  assert.equal(result.tokens_per_observed_active_hour.input_tokens, 1320);
  assert.equal(result.tokens_per_observed_active_hour.uncached_input_tokens, 300);
  assert.equal(result.first_activity_at, '2026-10-26T12:00:10.000Z');
  assert.equal(result.last_activity_at, '2026-10-26T12:05:00.000Z');
});

test('hourly activity splits UTC-aligned windows while keeping local labels', () => {
  const activity = createActivityMetrics('Asia/Tokyo');
  activity.add(
      '2026-10-26T14:59:59Z',
      root,
      delta(10)
  );
  activity.add(
      '2026-10-26T15:00:00Z',
      child,
      delta(20)
  );
  const result = activity.finish();
  assert.deepEqual(result.by_hour.map(({ local_start }) => local_start),
      ['2026-10-26T23:00', '2026-10-27T00:00']);
  assert.deepEqual(result.by_hour.map(({ start_at }) => start_at),
      ['2026-10-26T14:00:00.000Z', '2026-10-26T15:00:00.000Z']);
  assert.deepEqual(result.by_hour.map(({ observed_sessions }) => observed_sessions), [1, 1]);
});

test('unknown and fork sessions remain in other; empty report has no artificial rate', () => {
  const activity = createActivityMetrics();
  assert.equal(activity.finish().tokens_per_observed_active_hour, null);
  assert.equal(activity.finish().observed_active_minutes, 0);
  activity.add(
      '2026-10-27T00:00:00Z',
      fork,
      delta(
          24,
          12,
          4
      )
  );
  const result = activity.finish();
  assert.equal(result.by_hour[0].observed_other_sessions, 1);
  assert.equal(result.by_hour[0].by_kind.other.input_tokens, 24);
  assert.equal(result.by_hour[0].by_kind.root.input_tokens, 0);
  assert.equal(result.observed_active_minutes, 5);
  assert.equal(result.tokens_per_observed_active_hour.output_tokens, 48);
});

test('DST repeated local hour uses distinct UTC bucket identities', () => {
  const activity = createActivityMetrics('America/New_York');
  activity.add(
      '2026-11-01T05:30:00Z',
      root,
      delta(10)
  );
  activity.add(
      '2026-11-01T06:30:00Z',
      child,
      delta(20)
  );
  const result = activity.finish();
  assert.equal(result.by_hour.length, 2);
  assert.equal(result.by_hour[0].local_start, result.by_hour[1].local_start);
  assert.notEqual(result.by_hour[0].start_at, result.by_hour[1].start_at);
});

test('bucket and hour group observed usage by resolved root and Session', () => {
  const activity = createActivityMetrics('Asia/Tokyo');
  const a = { id: 'A', kind: 'root', role: null, root_session_id: 'A' };
  const developer = { id: 'A-dev', kind: 'subagent', role: 'developer', root_session_id: 'A' };
  const b = { id: 'B', kind: 'root', role: null, root_session_id: 'B' };
  const orphan = { id: 'O', kind: 'subagent', role: null, root_session_id: null };
  activity.add('2026-10-27T04:00:00Z', a, delta(100, 90, 3));
  activity.add('2026-10-27T04:00:20Z', developer, delta(200, 190, 4));
  activity.add('2026-10-27T04:01:00Z', developer, delta(25, 20, 2));
  activity.add('2026-10-27T04:02:00Z', b, delta(50, 30, 1));
  activity.add('2026-10-27T04:02:00Z', orphan, delta(40, 20, 2));
  activity.add('2026-10-27T04:03:00Z', a, delta(0));
  activity.add('2026-10-27T04:05:00Z', developer, delta(15, 10, 1));
  const result = activity.finish();
  const first = result.by_5minute_bucket[0];
  assert.deepEqual(first.by_root.map((group) => group.root_session_id), ['A', 'B', null]);
  assert.equal(first.total.input_tokens, 415);
  assert.equal(first.observed_sessions, 4);
  assert.equal(first.by_root[0].total.input_tokens, 325);
  assert.equal(first.by_root[0].by_kind.root.input_tokens, 100);
  assert.equal(first.by_root[0].by_kind.subagent.input_tokens, 225);
  assert.equal(first.by_root[0].observed_sessions, 2);
  assert.deepEqual(first.by_root[0].sessions.map((s) => s.id), ['A-dev', 'A']);
  assert.equal(first.by_root[0].sessions[0].role, 'developer');
  assert.equal(first.by_root[0].sessions[0].total.cached_input_tokens, 210);
  assert.equal(first.by_root[2].root_session_id, null);
  assert.equal(first.by_root[2].sessions[0].role, null);
  assert.equal(first.by_root.reduce((sum, group) => sum + group.total.input_tokens, 0),
      first.total.input_tokens);
  assert.equal(result.by_5minute_bucket[1].by_root[0].total.input_tokens, 15);
  assert.equal(result.by_hour[0].by_root[0].total.input_tokens, 340);
  assert.equal(result.by_hour[0].by_root.reduce((sum, group) => sum + group.total.input_tokens, 0),
      result.by_hour[0].total.input_tokens);
});

test('lineage resolved after token events is used by both activity windows', () => {
  const activity = createActivityMetrics();
  const child = { id: 'nested', kind: 'subagent', role: null, root_session_id: null };
  activity.add('2026-10-27T04:12:00Z', child, delta(200, 180, 4));
  child.root_session_id = 'resolved-root';
  const result = activity.finish();
  assert.equal(result.by_5minute_bucket[0].by_root[0].root_session_id, 'resolved-root');
  assert.equal(result.by_hour[0].by_root[0].root_session_id, 'resolved-root');
  assert.equal(result.by_5minute_bucket[0].by_root[0].sessions[0].role, null);
});

test('no usage preserves empty activity views', () => {
  const result = createActivityMetrics().finish();
  assert.deepEqual(result.by_hour, []);
  assert.deepEqual(result.by_5minute_bucket, []);
  assert.equal(result.tokens_per_observed_active_hour, null);
});
