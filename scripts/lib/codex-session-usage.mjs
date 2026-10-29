/**
 * Passive, read-only Codex rollout metrics.
 *
 * Session metadata is internal Codex data, not a stable public contract.
 * Only explicit parent/thread IDs and role metadata are used. Unknown roles
 * are never guessed. Usage is derived from successive cumulative token_count
 * snapshots, with cached/reasoning values treated as subsets.
 */
import { createReadStream, existsSync, readdirSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { join, resolve, sep } from 'node:path';
import { createActivityMetrics } from './codex-activity-metrics.mjs';

const FIELDS = ['input_tokens', 'cached_input_tokens', 'output_tokens', 'reasoning_output_tokens'];
const zeroUsage = () => Object.fromEntries(FIELDS.map((key) => [key, 0]));
const mergeUsage = (target, delta) => {
  for (const key of FIELDS) target[key] += delta[key];
};
const validUsage = (value) =>
    value && FIELDS.every((key) => Number.isFinite(value[key] ?? 0) && (value[key] ?? 0) >= 0);

export function tokenDelta(previous, current) {

  if (!validUsage(current)) return null;
  const reset = previous && FIELDS.some((key) => (current[key] ?? 0) < (previous[key] ?? 0));
  const base = !previous || reset ? zeroUsage() : previous;
  return Object.fromEntries(FIELDS.map((key) => [key, (current[key] ?? 0) - (base[key] ?? 0)]));
}

export function isInProject(sessionCwd, repoDirectories) {

  if (typeof sessionCwd !== 'string' || !sessionCwd) return false;
  const cwd = resolve(sessionCwd);
  return repoDirectories.some((dir) => cwd === dir || cwd.startsWith(dir + sep));
}

function rolloutFiles(folder) {

  if (!existsSync(folder)) return [];
  const entries = [];
  const dirs = [folder];
  while (dirs.length) {
    const dir = dirs.pop();
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const file = join(dir, entry.name);
      if (entry.isDirectory()) dirs.push(file);
      else if (entry.isFile()
          && entry.name.startsWith('rollout-')
          && entry.name.endsWith('.jsonl')) {
        entries.push(file);
      }
    }
  }
  return entries.sort();
}

/**
 * Explicit metadata-only lineage: session_id identifies a logical root, not
 * necessarily the current thread. Subagent spawn metadata can also carry an
 * immediate parent. A fork is reported separately rather than assumed to be
 * a newly billed/independent root.
 */
export function sessionIdentity(meta) {

  const spawn = meta.source?.subagent?.thread_spawn;
  // The thread ID and an explicitly recorded root ID are different concepts.
  // In particular, the immediate parent of a nested subagent is not its root.
  const id = typeof meta.id === 'string' && meta.id ? meta.id : null;
  const rawParent = meta.parent_thread_id ?? spawn?.parent_thread_id;
  const parent = typeof rawParent === 'string' && rawParent ? rawParent : null;
  const declaredRoot = typeof meta.session_id === 'string' && meta.session_id
      ? meta.session_id : null;
  const sourceSubagent = meta.source
      && typeof meta.source === 'object'
      && Object.hasOwn(meta.source, 'subagent');
  const kind = parent
  || sourceSubagent
  || meta.thread_source === 'subagent'
      ? 'subagent' : meta.forked_from_id ? 'fork' : id ? 'root' : 'unknown';
  const role = meta.agent_role ?? spawn?.agent_role ?? null;
  const nickname = meta.agent_nickname ?? spawn?.agent_nickname ?? null;
  return {
      id, root_session_id:        declaredRoot ?? (kind === 'root' ? id : null),
      parent_thread_id:           parent,
      kind, role:                 typeof role === 'string' && role ? role : null,
      nickname:                   typeof nickname === 'string' && nickname ? nickname : null,
      inherited_history_possible: Boolean(meta.forked_from_id || meta.subagent_history_start_ordinal != null),
  };
}

/**
 * Resolve root attribution only from an explicit root ID or a complete,
 * acyclic chain of observed immediate parents ending in a root thread.
 *
 * If metadata is missing, a parent is not present in the collected project,
 * or the lineage contains a cycle, attribution stays unknown. This runs after
 * reading all rollout files because parents may be discovered after children.
 */
export function resolveSessionRoots(sessions) {

  const byId = new Map(sessions
      .filter((session) => session.id)
      .map((session) => [session.id, session]));
  const resolved = new Map();

  function find(session, visiting) {

    if (resolved.has(session)) return resolved.get(session);
    if (visiting.has(session)) return null;
    visiting.add(session);
    let root = null;
    if (session.root_session_id) {
      // Root is explicitly recorded (or session is independently known root).
      root = session.root_session_id;
    }
    else if (session.parent_thread_id) {
      const parent = byId.get(session.parent_thread_id);
      if (parent) root = find(parent, visiting);
    }
    visiting.delete(session);
    resolved.set(session, root);
    return root;
  }

  for (const session of sessions) {
    session.root_session_id = find(session, new Set());
  }
}

function localDay(iso, formatter) {

  const pieces = Object.fromEntries(formatter
      .formatToParts(new Date(iso))
      .filter((part) => ['year', 'month', 'day'].includes(part.type))
      .map((part) => [part.type, part.value]));
  return pieces.year + '-' + pieces.month + '-' + pieces.day;
}

function phaseBucket() {
  return {
      total:        zeroUsage(), attributed_root_total: zeroUsage(),
      usage_events: 0, session_usage: new Map(),
      root_ids:     new Set(), subagent_ids: new Set(), unknown_lineage_ids: new Set()
  };
}

function finishPhase(phase) {
  return {
      total:             phase.total, attributed_root_total: phase.attributed_root_total,
      usage_events:      phase.usage_events,
      observed_sessions: phase.session_usage.size,
      observed_roots:    phase.root_ids.size, observed_subagents: phase.subagent_ids.size,
      unknown_lineage:   phase.unknown_lineage_ids.size,
      // Unknown-lineage usage remains in total, but is excluded from per-root
      // normalization so unknown sessions cannot inflate a known root's average.
      tokens_per_observed_root: phase.root_ids.size
                                  ? {
                                      input_tokens:  Math.round(phase.attributed_root_total.input_tokens / phase.root_ids.size),
                                      output_tokens: Math.round(phase.attributed_root_total.output_tokens / phase.root_ids.size)
                                  }
                                  : null
  };
}

/**
 * Cutover is an offset-aware ISO timestamp, not the calendar-day PR cutover.
 * Since remains UTC for backward compatibility. Dates in by_local_day use the
 * requested timezone, while by_day retains the legacy UTC contract.
 */
export async function collectCodexUsage({
  codexHome, repoDirectories, since, timezone = 'UTC', cutoverAt = null,
}) {

  const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
  });
  const cutoff = cutoverAt ? Date.parse(cutoverAt) : null;
  const result = {
      matched_sessions:        0, matched_usage_events: 0,
      by_day:                  {}, by_local_day: {}, total: zeroUsage(),
      checked_session_files:   0, invalid_lines: 0, skipped_missing_cwd: 0,
      duplicate_session_files: 0, skipped_inherited_events: 0,
      sessions:                [], root_groups: [], unattributed: { total: zeroUsage(), sessions: [] },
      comparison:              null, timezone, cutover_at: cutoverAt
  };
  const files = [...rolloutFiles(join(codexHome, 'sessions')),
    ...rolloutFiles(join(codexHome, 'archived_sessions'))];
  const activity = createActivityMetrics(timezone);
  const seenIds = new Set();
  const phases = { baseline: phaseBucket(), pilot: phaseBucket() };
  for (const file of files) {
    result.checked_session_files++;
    const lines = createInterface({ input: createReadStream(file), crlfDelay: Infinity });
    let accepted = false;
    let foundMeta = false;
    let previous = null;
    let session = null;
    let historyStart = null;
    for await (const line of lines) {
      if (!line.trim()) continue;
      let record;
      try {
        record = JSON.parse(line);
      }
      catch {
        result.invalid_lines++;
        continue;
      }
      const payload = record.payload ?? {};
      if (record.type === 'session_meta' && !foundMeta) {
        foundMeta = true;
        const identity = sessionIdentity(payload);
        const sessionKey = identity.id;
        accepted = isInProject(payload.cwd, repoDirectories)
            && (!sessionKey || !seenIds.has(sessionKey));
        if (accepted) {
          if (sessionKey) seenIds.add(sessionKey);
          result.matched_sessions++;
          historyStart = Number.isSafeInteger(payload.subagent_history_start_ordinal)
              ? payload.subagent_history_start_ordinal : null;
          session = {
              ...identity, total:   zeroUsage(), by_day: {},
              matched_usage_events: 0, first_usage_at: null, last_usage_at: null
          };
          result.sessions.push(session);
        }
        else if (!payload.cwd) result.skipped_missing_cwd++;
        else if (sessionKey && seenIds.has(sessionKey)) result.duplicate_session_files++;
      }
      if (!accepted
          || record.type !== 'event_msg'
          || payload.type !== 'token_count') continue;
      const cumulative = payload.info?.total_token_usage;
      const delta = tokenDelta(previous, cumulative);
      if (!delta) continue;
      previous = cumulative;
      // Copied parent transcript prefix is not a child's independent activity.
      if (historyStart !== null
          && Number.isSafeInteger(record.ordinal)
          && record.ordinal < historyStart) {
        result.skipped_inherited_events++;
        continue;
      }
      if (!record.timestamp || !Number.isFinite(Date.parse(record.timestamp))) continue;
      const when = Date.parse(record.timestamp);
      const day = new Date(when)
          .toISOString()
          .slice(0, 10);
      if (day < since) continue;
      const local = localDay(record.timestamp, formatter);
      for (const [target, date] of [[result.by_day, day],
        [result.by_local_day, local], [session.by_day, local]]) {
        if (!target[date]) target[date] = zeroUsage();
        mergeUsage(target[date], delta);
      }
      mergeUsage(result.total, delta);
      mergeUsage(session.total, delta);
      activity.add(
          record.timestamp,
          session,
          delta
      );
      session.matched_usage_events++;
      result.matched_usage_events++;
      session.first_usage_at ??= record.timestamp;
      session.last_usage_at = record.timestamp;
      if (cutoff !== null) {
        const phase = when < cutoff ? phases.baseline : phases.pilot;
        mergeUsage(phase.total, delta);
        phase.usage_events++;
        if (!phase.session_usage.has(session)) phase.session_usage.set(session, zeroUsage());
        mergeUsage(phase.session_usage.get(session), delta);
      }
    }
  }
  resolveSessionRoots(result.sessions);
  for (const phase of Object.values(phases)) {
    for (const [session, usage] of phase.session_usage) {
      if (session.root_session_id) {
        phase.root_ids.add(session.root_session_id);
        mergeUsage(phase.attributed_root_total, usage);
      }
      else {
        phase.unknown_lineage_ids.add(session);
      }
      if (session.kind === 'subagent') phase.subagent_ids.add(session);
    }
  }
  const groups = new Map();
  for (const session of result.sessions) {
    const groupId = session.root_session_id;
    if (!groupId) {
      result.unattributed.sessions.push(session.id);
      mergeUsage(result.unattributed.total, session.total);
      continue;
    }
    if (!groups.has(groupId)) groups.set(groupId, {
        root_session_id: groupId,
        total:           zeroUsage(), root_sessions: 0, subagent_sessions: 0,
        unknown_roles:   0, roles: {}, sessions: []
    });
    const group = groups.get(groupId);
    mergeUsage(group.total, session.total);
    group.sessions.push(session.id);
    if (session.kind === 'subagent') group.subagent_sessions++;
    else if (session.kind === 'root') group.root_sessions++;
    if (!session.role) group.unknown_roles++;
    else {
      group.roles[session.role] ??= zeroUsage();
      mergeUsage(group.roles[session.role], session.total);
    }
  }
  result.root_groups = [...groups.values()].sort((a, b) =>
      b.total.input_tokens + b.total.output_tokens - a.total.input_tokens - a.total.output_tokens);
  result.sessions.sort((a, b) =>
      b.total.input_tokens + b.total.output_tokens - a.total.input_tokens - a.total.output_tokens);
  if (cutoff !== null) result.comparison = {
      baseline: finishPhase(phases.baseline), pilot: finishPhase(phases.pilot),
  };
  result.activity = activity.finish();
  return result;
}
