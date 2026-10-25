#!/usr/bin/env node
/**
 * Passive project metrics collector.
 *
 * Reads existing Codex session JSONL and public/private GitHub PR metadata via
 * the authenticated GitHub CLI. Does not invoke Codex, change GitHub state,
 * send session content to a server, or enable OTel.
 *
 * Cached input tokens are a subset of input tokens; reasoning output tokens
 * are a subset of output tokens. Never add either to the total a second time.
 */
import { spawnSync } from 'node:child_process';
import { createReadStream, existsSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { homedir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const FIELDS = ['input_tokens', 'cached_input_tokens', 'output_tokens', 'reasoning_output_tokens'];
const DEFAULT_REPO = 'gachakra/nuxt-cq-usecase-to-ui-state-architecture';
const today = () => new Date().toISOString().slice(0, 10);
const isoDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value + 'T00:00:00Z'))) {
    throw new Error('Expected a valid YYYY-MM-DD date: ' + value);
  }
  return value;
};
const zeroUsage = () => Object.fromEntries(FIELDS.map((key) => [key, 0]));
const mergeUsage = (target, delta) => {
  for (const key of FIELDS) target[key] += delta[key];
};
const validUsage = (value) =>
  value && FIELDS.every((key) => Number.isFinite(value[key] ?? 0) && (value[key] ?? 0) >= 0);

/**
 * Convert per-session cumulative snapshots into response deltas.
 * Repeated totals yield zero; a reset is treated as a fresh counter epoch.
 * For sessions spanning the cutover, deltas use their own event timestamps.
 */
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
      else if (entry.isFile() && entry.name.startsWith('rollout-') && entry.name.endsWith('.jsonl')) {
        entries.push(file);
      }
    }
  }
  return entries;
}

/**
 * Only project-matched sessions contribute. JSONL is streamed and only usage
 * counters are retained; prompts/tool outputs are never exported.
 */
export async function collectCodexUsage({ codexHome, repoDirectories, since }) {
  const result = { matched_sessions: 0, matched_usage_events: 0, by_day: {}, total: zeroUsage(),
    checked_session_files: 0, invalid_lines: 0, skipped_missing_cwd: 0 };
  const files = [...rolloutFiles(join(codexHome, 'sessions')),
    ...rolloutFiles(join(codexHome, 'archived_sessions'))];
  const seenIds = new Set();
  for (const file of files) {
    result.checked_session_files += 1;
    const lines = createInterface({ input: createReadStream(file), crlfDelay: Infinity });
    let accepted = false;
    let foundMeta = false;
    let previous = null;
    let sessionId = '';
    for await (const line of lines) {
      if (!line.trim()) continue;
      let record;
      try { record = JSON.parse(line); }
      catch { result.invalid_lines += 1; continue; }
      const payload = record.payload ?? {};
      if (record.type === 'session_meta' && !foundMeta) {
        foundMeta = true;
        sessionId = payload.id ?? payload.session_id ?? '';
        accepted = isInProject(payload.cwd, repoDirectories) && (!sessionId || !seenIds.has(sessionId));
        if (accepted) {
          result.matched_sessions += 1;
          if (sessionId) seenIds.add(sessionId);
        } else if (!payload.cwd) result.skipped_missing_cwd += 1;
      }
      if (!accepted || record.type !== 'event_msg' || payload.type !== 'token_count') continue;
      const cumulative = payload.info?.total_token_usage;
      const delta = tokenDelta(previous, cumulative);
      if (!delta) continue; // Rate-limit-only messages are not token usage.
      previous = cumulative;
      if (!record.timestamp || record.timestamp.slice(0, 10) < since) continue;
      const date = record.timestamp.slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
      if (!result.by_day[date]) result.by_day[date] = zeroUsage();
      mergeUsage(result.by_day[date], delta);
      mergeUsage(result.total, delta);
      result.matched_usage_events += 1;
    }
  }
  return result;
}

const gh = (endpoint, { paginate = false } = {}) => {
  const args = ['api'];
  if (paginate) args.push('--paginate', '--slurp');
  args.push(endpoint);
  const result = spawnSync('gh', args, { encoding: 'utf8', maxBuffer: 48 * 1024 * 1024,
    timeout: 120_000, stdio: ['ignore', 'pipe', 'pipe'] });
  if (result.error || result.status !== 0) {
    throw new Error('GitHub read failed for ' + endpoint + ': ' +
      (result.stderr?.trim() || result.error?.message || 'unknown failure'));
  }
  const parsed = JSON.parse(result.stdout);
  return paginate ? parsed.flat() : parsed;
};

const isBot = (user) => user?.type === 'Bot' || (user?.login ?? '').endsWith('[bot]');
const toDate = (value) => value ? Date.parse(value) : NaN;
const hours = (start, end) => Number.isFinite(toDate(start)) && Number.isFinite(toDate(end))
  ? Math.round(((toDate(end) - toDate(start)) / 3_600_000) * 10) / 10 : null;
const roleOf = (login) => {
  if (!login) return null;
  // Rename 前の履歴も同じ役割へ集計する。GitHub 書き込みの認可には使用しない。
  if (['gachakra-cdx-dev[bot]', 'gachakra-cdx-develop[bot]'].includes(login)) return 'developer';
  if (login === 'gachakra-cdx-review[bot]') return 'reviewer';
  if (login === 'gachakra-cdx-design[bot]') return 'designer';
  return null;
};

/** PR metrics are proxies for activity, not a correctness or causal-quality score. */
export function summarizePullRequest({ pr, reviews, comments, commits, runs, cutover }) {
  const reviewTime = reviews.map((r) => r.submitted_at).filter(Boolean)
    .sort()[0] ?? null;
  const actors = { developer: 0, reviewer: 0, designer: 0 };
  for (const item of [...reviews, ...comments]) {
    const role = roleOf(item.user?.login);
    if (role) actors[role] += 1;
  }
  const relatedRuns = runs.filter((run) => (run.pull_requests ?? [])
    .some((candidate) => candidate.number === pr.number));
  return {
    number: pr.number,
    url: pr.html_url,
    title: pr.title,
    created_at: pr.created_at,
    merged_at: pr.merged_at,
    phase: cutover ? (pr.created_at?.slice(0, 10) < cutover ? 'baseline' : 'pilot') : 'unclassified',
    merged: Boolean(pr.merged_at),
    elapsed_to_merge_hours: pr.merged_at ? hours(pr.created_at, pr.merged_at) : null,
    commits: commits.length,
    review_submissions: reviews.filter((r) => r.state !== 'PENDING').length,
    unique_reviewers: new Set(reviews.filter((r) => r.state !== 'PENDING')
      .map((r) => r.user?.login).filter(Boolean)).size,
    commits_after_first_review: reviewTime ?
      commits.filter((c) => toDate(c.commit?.committer?.date) > toDate(reviewTime)).length : 0,
    human_comments: comments.filter((c) => !isBot(c.user)).length,
    bot_comments: comments.filter((c) => isBot(c.user)).length,
    bot_activity: actors,
    ci_failed_runs: relatedRuns.filter((r) => ['failure', 'timed_out'].includes(r.conclusion)).length,
    ci_completed_runs: relatedRuns.filter((r) => r.status === 'completed').length,
  };
}

export function summarizePhases(prs) {
  const output = {};
  for (const phase of ['baseline', 'pilot', 'unclassified']) {
    const rows = prs.filter((r) => r.phase === phase);
    const merged = rows.filter((r) => r.merged && r.elapsed_to_merge_hours !== null);
    const ordered = merged.map((r) => r.elapsed_to_merge_hours).sort((a, b) => a - b);
    output[phase] = {
      prs: rows.length,
      merged_prs: merged.length,
      median_elapsed_to_merge_hours: ordered.length
        ? (ordered[Math.floor((ordered.length - 1) / 2)] + ordered[Math.floor(ordered.length / 2)]) / 2
        : null,
      review_submissions: rows.reduce((n, r) => n + r.review_submissions, 0),
      commits_after_first_review: rows.reduce((n, r) => n + r.commits_after_first_review, 0),
      human_comments: rows.reduce((n, r) => n + r.human_comments, 0),
      // A missing CI history is not evidence of zero failures. Keep phase metrics unknown
      // even when only some PRs have unavailable Actions access.
      failed_ci_runs: rows.some((r) => r.ci_failed_runs == null)
        ? null
        : rows.reduce((n, r) => n + r.ci_failed_runs, 0),
    };
  }
  return output;
}

export function parseArgs(argv) {
  const options = {
    repo: DEFAULT_REPO,
    repoDirectories: [resolve(process.cwd())],
    codexHome: resolve(process.env.CODEX_HOME ?? join(homedir(), '.codex')),
    since: new Date(Date.now() - 90 * 86_400_000).toISOString().slice(0, 10),
    cutover: process.env.CODEX_METRICS_CUTOVER || null,
    limit: 40, output: null, json: false, localOnly: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    if (flag === '--json') { options.json = true; continue; }
    if (flag === '--local-only') { options.localOnly = true; continue; }
    const value = argv[++i];
    if (!value) throw new Error('Missing value for ' + flag);
    if (flag === '--repo') options.repo = value;
    else if (flag === '--repo-dir') options.repoDirectories = [resolve(value)];
    else if (flag === '--extra-repo-dir') options.repoDirectories.push(resolve(value));
    else if (flag === '--codex-home') options.codexHome = resolve(value);
    else if (flag === '--since') options.since = isoDate(value);
    else if (flag === '--cutover') options.cutover = isoDate(value);
    else if (flag === '--limit') options.limit = Number(value);
    else if (flag === '--output') options.output = resolve(value);
    else throw new Error('Unknown option: ' + flag);
  }
  if (!/^[\w.-]+\/[\w.-]+$/.test(options.repo)) throw new Error('Invalid owner/repo');
  if (!Number.isSafeInteger(options.limit) || options.limit < 1 || options.limit > 200) {
    throw new Error('--limit must be an integer from 1 to 200');
  }
  return options;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const codex = await collectCodexUsage(opts);
  const limitations = [
    'Codex usage is local-session and UTC-day based, not reliably attributed to individual PRs or agent roles.',
    'GitHub comment/review/commit counts do not measure review correctness or time spent manually in chat.',
    'Elapsed PR time includes idle time, human waits, and draft periods; it is not active work time.',
    'Archived, forked or differently scoped Codex sessions can make coverage incomplete.',
    'No AI model inference is invoked by this collector.',
  ];
  const report = {
    generated_at: new Date().toISOString(), repository: opts.repo, since: opts.since,
    cutover: opts.cutover, codex, github: { prs: [], phases: {}, ci_available: false },
    limitations,
  };
  if (!opts.localOnly) {
    const prefix = 'repos/' + opts.repo;
    const pulls = gh(prefix + '/pulls?state=all&per_page=100&sort=created&direction=desc', { paginate: true })
      .filter((pr) => pr.created_at?.slice(0, 10) >= opts.since)
      .slice(0, opts.limit);
    let runs = [];
    try {
      runs = gh(prefix + '/actions/runs?event=pull_request&per_page=100', { paginate: true })
        .flatMap((page) => page.workflow_runs ?? []);
      report.github.ci_available = true;
    } catch {
      limitations.push('Actions run API unavailable; CI counts are incomplete and shown as null.');
    }
    for (const pr of pulls) {
      const base = prefix + '/pulls/' + pr.number;
      const reviews = gh(base + '/reviews?per_page=100', { paginate: true });
      const comments = gh(prefix + '/issues/' + pr.number + '/comments?per_page=100', { paginate: true });
      const commits = gh(base + '/commits?per_page=100', { paginate: true });
      const row = summarizePullRequest({ pr, reviews, comments, commits, runs, cutover: opts.cutover });
      if (!report.github.ci_available) {
        row.ci_failed_runs = null;
        row.ci_completed_runs = null;
      }
      report.github.prs.push(row);
    }
    report.github.phases = summarizePhases(report.github.prs);
  }
  if (opts.output) {
    mkdirSync(dirname(opts.output), { recursive: true });
    writeFileSync(opts.output, JSON.stringify(report, null, 2) + '\n', { mode: 0o600 });
  }
  if (opts.json) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }
  console.log('Codex/GitHub metrics (' + opts.since + '–' + today() + ')');
  console.log('Codex project sessions: ' + codex.matched_sessions +
    ' | input=' + codex.total.input_tokens +
    ' (cached=' + codex.total.cached_input_tokens + ')' +
    ' | output=' + codex.total.output_tokens);
  if (!opts.localOnly) {
    console.log('GitHub PRs: ' + report.github.prs.length +
      ' | CI data available: ' + report.github.ci_available);
    for (const [phase, row] of Object.entries(report.github.phases)) {
      if (!row.prs) continue;
      console.log('  ' + phase + ': ' + row.prs + ' PRs, ' + row.merged_prs +
        ' merged, median elapsed=' + (row.median_elapsed_to_merge_hours ?? 'N/A') +
        ' h, review submissions=' + row.review_submissions +
        ', human PR comments=' + row.human_comments);
    }
  }
  if (opts.output) console.log('Local report: ' + opts.output);
  console.log('Note: this is activity measurement, not a review-quality score.');
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
