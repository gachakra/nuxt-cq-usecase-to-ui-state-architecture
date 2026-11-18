/**
 * Time-bucketed observations of Codex token usage, not wall-clock execution time.
 *
 * Token deltas have already been validated, de-duplicated and filtered by the
 * session collector. Only a positive token delta counts as observed activity:
 * repeated cumulative snapshots cannot create false active time or concurrency.
 *
 * UTC-aligned windows identify buckets uniquely across DST transitions. Local
 * labels are for display only; they are not bucket identities. A shared bucket
 * means multiple sessions emitted usage observations in the same interval,
 * not that inference was simultaneous throughout that interval.
 */
const USAGE_FIELDS = ['input_tokens', 'cached_input_tokens', 'output_tokens', 'reasoning_output_tokens'];
const BUCKET_MINUTES = 5;
const BUCKET_MS = BUCKET_MINUTES * 60_000;
const HOUR_MS = 60 * 60_000;

const emptyUsage = () => Object.fromEntries(USAGE_FIELDS.map((field) => [field, 0]));
const addUsage = (target, usage) => {
  for (const field of USAGE_FIELDS) target[field] += usage[field];
};
const positiveUsage = (usage) => USAGE_FIELDS.some((field) => usage[field] > 0);
const kindOf = (session) => session.kind === 'root' || session.kind === 'subagent'
    ? session.kind : 'other';

function createBucket(startMs) {
  return {
      startMs, total: emptyUsage(),
      byKind:         { root: emptyUsage(), subagent: emptyUsage(), other: emptyUsage() },
      sessions:       new Set(),
      sessionsByKind: { root: new Set(), subagent: new Set(), other: new Set() },
      // Root IDs can be resolved only after the complete parent graph is read.
      sessionUsage: new Map(),
  };
}

function record(bucket, session, kind, delta) {
  addUsage(bucket.total, delta);
  addUsage(bucket.byKind[kind], delta);
  bucket.sessions.add(session);
  bucket.sessionsByKind[kind].add(session);
  if (!bucket.sessionUsage.has(session)) bucket.sessionUsage.set(session, emptyUsage());
  addUsage(bucket.sessionUsage.get(session), delta);
}

/**
 * Group positive usage by resolved lineage, preserving a null group when
 * metadata is incomplete. This runs only in finish(), after the collector has
 * resolved immediate parent chains; it never infers a role from UI labels.
 */
function byRoot(bucket) {
  const groups = new Map();
  for (const [session, usage] of bucket.sessionUsage) {
    const rootId = session.root_session_id ?? null;
    if (!groups.has(rootId)) groups.set(rootId, {
        root_session_id:   rootId,
        total:             emptyUsage(),
        by_kind:           { root: emptyUsage(), subagent: emptyUsage(), other: emptyUsage() },
        observed_sessions: 0,
        sessions:          [],
    });
    const group = groups.get(rootId);
    addUsage(group.total, usage);
    addUsage(group.by_kind[kindOf(session)], usage);
    group.observed_sessions += 1;
    group.sessions.push({
        id:       session.id ?? null,
        kind:     session.kind ?? 'unknown',
        role:     session.role ?? null,
        nickname: session.nickname ?? null,
        total:    usage,
    });
  }
  for (const group of groups.values()) {
    group.sessions.sort((a, b) =>
        b.total.input_tokens - a.total.input_tokens || (a.id ?? '').localeCompare(b.id ?? ''));
  }
  return [...groups.values()].sort((a, b) =>
      b.total.input_tokens - a.total.input_tokens
      || (a.root_session_id ?? '').localeCompare(b.root_session_id ?? ''));
}

function present(bucket, formatLocal) {
  return {
      start_at:                   new Date(bucket.startMs).toISOString(),
      local_start:                formatLocal(bucket.startMs),
      total:                      bucket.total,
      by_kind:                    bucket.byKind,
      observed_sessions:          bucket.sessions.size,
      observed_root_sessions:     bucket.sessionsByKind.root.size,
      observed_subagent_sessions: bucket.sessionsByKind.subagent.size,
      observed_other_sessions:    bucket.sessionsByKind.other.size,
      by_root:                    byRoot(bucket),
  };
}

/**
 * Accumulate local JSONL usage observations without storing prompt content.
 *
 * "Observed active time" is the count of distinct UTC 5-minute buckets with
 * positive token usage multiplied by five. This intentionally overestimates
 * brief activity and underestimates unlogged computation/reading/waiting.
 * Intersecting root and child observations contribute only one time bucket to
 * the denominator. Unknown/forked session kinds stay separate as "other".
 * Root attribution is evaluated in finish(), after resolveSessionRoots().
 */
export function createActivityMetrics(timezone = 'UTC') {
  const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour:     '2-digit', minute: '2-digit', hourCycle: 'h23',
  });
  const formatLocal = (ms) => {
    const parts = Object.fromEntries(formatter.formatToParts(new Date(ms))
        .filter((part) => ['year', 'month', 'day', 'hour', 'minute'].includes(part.type))
        .map((part) => [part.type, part.value]));
    return parts.year + '-' + parts.month + '-' + parts.day + 'T' + parts.hour + ':' + parts.minute;
  };
  const buckets = new Map();
  const hours = new Map();
  const total = emptyUsage();
  let firstMs = null;
  let lastMs = null;

  return {
      add(timestamp, session, delta) {
        if (!positiveUsage(delta)) return;
        const ms = Date.parse(timestamp);
        if (!Number.isFinite(ms)) return;
        const kind = kindOf(session);
        const bucketStart = Math.floor(ms / BUCKET_MS) * BUCKET_MS;
        const hourStart = Math.floor(ms / HOUR_MS) * HOUR_MS;
        if (!buckets.has(bucketStart)) buckets.set(bucketStart, createBucket(bucketStart));
        if (!hours.has(hourStart)) hours.set(hourStart, createBucket(hourStart));
        record(buckets.get(bucketStart), session, kind, delta);
        record(hours.get(hourStart), session, kind, delta);
        addUsage(total, delta);
        firstMs = firstMs === null ? ms : Math.min(ms, firstMs);
        lastMs = lastMs === null ? ms : Math.max(ms, lastMs);
      },
      finish() {
        const byBucket = [...buckets.values()].sort((a, b) => a.startMs - b.startMs)
            .map((bucket) => present(bucket, formatLocal));
        const byHour = [...hours.values()].sort((a, b) => a.startMs - b.startMs)
            .map((hour) => present(hour, formatLocal));
        const activeMinutes = byBucket.length * BUCKET_MINUTES;
        const perHour = activeMinutes ? {
            input_tokens:            Math.round(total.input_tokens * 60 / activeMinutes),
            cached_input_tokens:     Math.round(total.cached_input_tokens * 60 / activeMinutes),
            uncached_input_tokens:   Math.round((total.input_tokens - total.cached_input_tokens) * 60 / activeMinutes),
            output_tokens:           Math.round(total.output_tokens * 60 / activeMinutes),
            reasoning_output_tokens: Math.round(total.reasoning_output_tokens * 60 / activeMinutes),
        } : null;
        return {
            timezone, bucket_minutes:                  BUCKET_MINUTES, total,
            first_activity_at:                         firstMs === null ? null : new Date(firstMs).toISOString(),
            last_activity_at:                          lastMs === null ? null : new Date(lastMs).toISOString(),
            observed_active_bucket_count:              byBucket.length,
            observed_active_minutes:                   activeMinutes,
            peak_observed_sessions_in_bucket:          byBucket.reduce((max, b) => Math.max(max, b.observed_sessions), 0),
            peak_observed_subagent_sessions_in_bucket: byBucket.reduce((max, b) => Math.max(max, b.observed_subagent_sessions), 0),
            tokens_per_observed_active_hour:           perHour,
            by_hour:                                   byHour,
            by_5minute_bucket:                         byBucket,
        };
      },
  };
}
