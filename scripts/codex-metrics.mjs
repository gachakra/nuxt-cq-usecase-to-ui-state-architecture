#!/usr/bin/env node
/**
 * Passive Codex / GitHub metrics CLI.
 *
 * Session usage is measured from local Codex JSONL. The GitHub client only
 * reads PR activity; transient API errors are retried and per-PR failures
 * are reported explicitly instead of aborting the entire report.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { collectCodexUsage } from './lib/codex-session-usage.mjs';
import { githubGet } from './lib/github-metrics-client.mjs';

export { collectCodexUsage, isInProject, tokenDelta, sessionIdentity } from './lib/codex-session-usage.mjs';

const DEFAULT_REPO = 'gachakra/nuxt-cq-usecase-to-ui-state-architecture';
const today = () => new Date()
    .toISOString()
    .slice(0, 10);
const isoDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value + 'T00:00:00Z'))) {
    throw new Error('Expected a valid YYYY-MM-DD date: ' + value);
  }
  return value;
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

/**
 * PR metrics are proxies for activity, not a correctness or causal-quality score.
 */
export function summarizePullRequest({ pr, reviews, comments, commits, runs, cutover }) {

  const reviewTime = reviews
      .map((r) => r.submitted_at)
      .filter(Boolean)
      .sort()[0] ?? null;
  const actors = { developer: 0, reviewer: 0, designer: 0 };
  for (const item of [...reviews, ...comments]) {
    const role = roleOf(item.user?.login);
    if (role) actors[role] += 1;
  }
  const relatedRuns = runs.filter((run) => (run.pull_requests ?? [])
      .some((candidate) => candidate.number === pr.number));
  return {
      number:                     pr.number,
      url:                        pr.html_url,
      title:                      pr.title,
      created_at:                 pr.created_at,
      merged_at:                  pr.merged_at,
      phase:                      cutover ? (pr.created_at?.slice(0, 10) < cutover ? 'baseline' : 'pilot') : 'unclassified',
      merged:                     Boolean(pr.merged_at),
      elapsed_to_merge_hours:     pr.merged_at ? hours(pr.created_at, pr.merged_at) : null,
      commits:                    commits.length,
      review_submissions:         reviews.filter((r) => r.state !== 'PENDING').length,
      unique_reviewers:           new Set(reviews
          .filter((r) => r.state !== 'PENDING')
          .map((r) => r.user?.login)
          .filter(Boolean)).size,
      commits_after_first_review: reviewTime ?
                                    commits.filter((c) => toDate(c.commit?.committer?.date) > toDate(reviewTime)).length : 0,
      human_comments:             comments.filter((c) => !isBot(c.user)).length,
      bot_comments:               comments.filter((c) => isBot(c.user)).length,
      bot_activity:               actors,
      ci_failed_runs:             relatedRuns.filter((r) => ['failure', 'timed_out'].includes(r.conclusion)).length,
      ci_completed_runs:          relatedRuns.filter((r) => r.status === 'completed').length,
  };
}

/**
 * Preserve lifecycle facts already present in the PR list when detail API
 * calls fail. Unknown review/commit/comment metrics stay null; known merge
 * dates must not be misreported as an unknown or non-merged PR.
 */
export function summarizeIncompletePullRequest(pr, cutover) {
  return {
      number:                     pr.number, url: pr.html_url, title: pr.title,
      created_at:                 pr.created_at, merged_at: pr.merged_at,
      phase:                      cutover ? (pr.created_at?.slice(0, 10) < cutover ? 'baseline' : 'pilot') : 'unclassified',
      incomplete:                 true, merged: Boolean(pr.merged_at),
      elapsed_to_merge_hours:     pr.merged_at ? hours(pr.created_at, pr.merged_at) : null,
      commits:                    null, review_submissions: null, unique_reviewers: null,
      commits_after_first_review: null,
      human_comments:             null, bot_comments: null, bot_activity: null,
      ci_failed_runs:             null, ci_completed_runs: null,
  };
}

export function summarizePhases(prs) {

  const output = {};
  for (const phase of ['baseline', 'pilot', 'unclassified']) {
    const rows = prs.filter((r) => r.phase === phase);
    const merged = rows.filter((r) => r.merged);
    const elapsedSamples = merged.filter((r) => r.elapsed_to_merge_hours !== null);
    const ordered = elapsedSamples
        .map((r) => r.elapsed_to_merge_hours)
        .sort((a, b) => a - b);
    output[phase] = {
        prs:                           rows.length,
        merged_prs:                    merged.length,
        elapsed_to_merge_sample_count: elapsedSamples.length,
        median_elapsed_to_merge_hours: ordered.length
                                         ? (ordered[Math.floor((ordered.length - 1) / 2)] + ordered[Math.floor(ordered.length / 2)]) / 2
                                         : null,
        review_submissions:            rows.some((r) => r.review_submissions == null) ? null : rows.reduce((n, r) => n + r.review_submissions, 0),
        commits_after_first_review:    rows.some((r) => r.commits_after_first_review == null) ? null : rows.reduce((n, r) => n + r.commits_after_first_review, 0),
        human_comments:                rows.some((r) => r.human_comments == null) ? null : rows.reduce((n, r) => n + r.human_comments, 0),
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
      repo:            DEFAULT_REPO,
      repoDirectories: [resolve(process.cwd())],
      codexHome:       resolve(process.env.CODEX_HOME ?? join(homedir(), '.codex')),
      since:           new Date(Date.now() - 90 * 86_400_000)
          .toISOString()
          .slice(0, 10),
      cutover:         process.env.CODEX_METRICS_CUTOVER || null,
      cutoverAt:       null, timezone: 'UTC',
      limit:           40, output: null, json: false, localOnly: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    if (flag === '--json') {
      options.json = true;
      continue;
    }
    if (flag === '--local-only') {
      options.localOnly = true;
      continue;
    }
    const value = argv[++i];
    if (!value) throw new Error('Missing value for ' + flag);
    if (flag === '--repo') options.repo = value;
    else if (flag === '--repo-dir') options.repoDirectories = [resolve(value)];
    else if (flag === '--extra-repo-dir') options.repoDirectories.push(resolve(value));
    else if (flag === '--codex-home') options.codexHome = resolve(value);
    else if (flag === '--since') options.since = isoDate(value);
    else if (flag === '--cutover') options.cutover = isoDate(value);
    else if (flag === '--cutover-at') {
      if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})$/.test(value)
          || !Number.isFinite(Date.parse(value))) {
        throw new Error('--cutover-at must be ISO 8601 with Z or an explicit UTC offset');
      }
      options.cutoverAt = value;
    }
    else if (flag === '--timezone') {
      try {
        new Intl.DateTimeFormat('en-US', { timeZone: value });
      }
      catch {
        throw new Error('Unknown IANA timezone: ' + value);
      }
      options.timezone = value;
    }
    else if (flag === '--limit') options.limit = Number(value);
    else if (flag === '--output') options.output = resolve(value);
    else throw new Error('Unknown option: ' + flag);
  }
  if (!/^[\w.-]+\/[\w.-]+$/.test(options.repo)) throw new Error('Invalid owner/repo');
  if (!Number.isSafeInteger(options.limit)
      || options.limit < 1
      || options.limit > 200) {
    throw new Error('--limit must be an integer from 1 to 200');
  }
  return options;
}

async function main() {

  const opts = parseArgs(process.argv.slice(2));
  const codex = await collectCodexUsage(opts);
  const limitations = [
    'Token usage is from local JSONL; PR attribution remains unavailable. Agent roles are only assigned when explicitly recorded.',
    'by_day is UTC; by_local_day uses the requested timezone; token cutover requires --cutover-at.',
    'Inherited/fork history without reliable ordinal metadata can cause overcounting; local logs are not billing records.',
    'GitHub comment/review/commit counts do not measure review correctness or time spent manually in chat.',
    'Elapsed PR time includes idle time, human waits, and draft periods; it is not active work time.',
    'Archived, forked or differently scoped Codex sessions can make coverage incomplete.',
    'Observed activity uses positive-token 5-minute UTC buckets; shared buckets are not proof of simultaneous inference or human work time.',
    'No AI model inference is invoked by this collector.',
  ];
  const report = {
      generated_at:  new Date().toISOString(), repository: opts.repo, since: opts.since,
      cutover:       opts.cutover, cutover_at: opts.cutoverAt, timezone: opts.timezone,
      codex, github: { prs: [], phases: {}, ci_available: false, failed_prs: [] },
      limitations,
  };
  if (!opts.localOnly) {
    const prefix = 'repos/' + opts.repo;
    const pulls = (await githubGet(prefix + '/pulls?state=all&per_page=100&sort=created&direction=desc', { paginate: true }))
        .filter((pr) => pr.created_at?.slice(0, 10) >= opts.since)
        .slice(0, opts.limit);
    let runs = [];
    try {
      runs = (await githubGet(prefix + '/actions/runs?event=pull_request&per_page=100', { paginate: true }))
          .flatMap((page) => page.workflow_runs ?? []);
      report.github.ci_available = true;
    }
    catch {
      limitations.push('Actions run API unavailable; CI counts are incomplete and shown as null.');
    }
    let stopAfterRateLimit = false;
    for (const pr of pulls) {
      if (stopAfterRateLimit) {
        const reason = 'Skipped: GitHub API returned HTTP 403/429; further requests were stopped.';
        report.github.failed_prs.push({ number: pr.number, reason });
        report.github.prs.push(summarizeIncompletePullRequest(pr, opts.cutover));
        continue;
      }
      const base = prefix + '/pulls/' + pr.number;
      try {
        const reviews = await githubGet(base + '/reviews?per_page=100', { paginate: true });
        const comments = await githubGet(prefix + '/issues/' + pr.number + '/comments?per_page=100', { paginate: true });
        const commits = await githubGet(base + '/commits?per_page=100', { paginate: true });
        const row = summarizePullRequest({ pr, reviews, comments, commits, runs, cutover: opts.cutover });
        if (!report.github.ci_available) {
          row.ci_failed_runs = null;
          row.ci_completed_runs = null;
        }
        report.github.prs.push(row);
      }
      catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        if (error?.httpStatus === 403 || error?.httpStatus === 429) {
          stopAfterRateLimit = true;
        }
        report.github.failed_prs.push({ number: pr.number, reason });
        report.github.prs.push(summarizeIncompletePullRequest(pr, opts.cutover));
      }
    }
    if (report.github.failed_prs.length) {
      limitations.push('Some PR API calls failed after retries; those PR rows are incomplete, and affected phase totals are null.');
    }
    report.github.phases = summarizePhases(report.github.prs);
  }
  if (opts.output) {
    mkdirSync(dirname(opts.output), { recursive: true });
    writeFileSync(
        opts.output,
        JSON.stringify(
            report,
            null,
            2
        ) + '\n',
        { mode: 0o600 }
    );
  }
  if (opts.json) {
    console.log(JSON.stringify(
        report,
        null,
        2
    ));
    return;
  }
  console.log('Codex/GitHub metrics (' + opts.since + '–' + today() + ')');
  console.log('Codex project sessions: ' + codex.matched_sessions +
      ' | input=' + codex.total.input_tokens +
      ' (cached=' + codex.total.cached_input_tokens + ')' +
      ' | output=' + codex.total.output_tokens);
  console.log('Observed active 5-minute buckets: ' + codex.activity.observed_active_bucket_count +
      ' (' + codex.activity.observed_active_minutes + ' observed minutes)' +
      ' | peak sessions/bucket=' + codex.activity.peak_observed_sessions_in_bucket);
  if (codex.root_groups.length) {
    console.log('Top root groups (input/output, includes known subagents):');
    for (const group of codex.root_groups.slice(0, 5)) {
      console.log('  ' + group.root_session_id + ': ' + group.total.input_tokens +
          '/' + group.total.output_tokens + ' (subagents=' + group.subagent_sessions + ')');
    }
  }
  if (codex.comparison) {
    for (const [name, row] of Object.entries(codex.comparison)) {
      console.log('  ' + name + ': input=' + row.total.input_tokens +
          ', output=' + row.total.output_tokens +
          ', observed_roots=' + row.observed_roots +
          ', observed_subagents=' + row.observed_subagents);
    }
  }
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
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
