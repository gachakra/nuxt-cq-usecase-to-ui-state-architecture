/**
 * Read-only GitHub metrics requests via an already authenticated gh CLI.
 * Only transient 502/503/504 errors are retried (bounded exponential delay).
 * 403/429 rate limits and authorization errors are not blindly retried.
 */
import { spawnSync } from 'node:child_process';

export function ghInvoke(endpoint, { paginate = false } = {}) {

  const args = ['api'];
  if (paginate) args.push('--paginate', '--slurp');
  args.push(endpoint);
  return spawnSync(
      'gh',
      args,
      {
          encoding: 'utf8', maxBuffer: 48 * 1024 * 1024,
          timeout:                     120_000, stdio: ['ignore', 'pipe', 'pipe']
      }
  );
}

/**
 * Injectable invoke/wait functions allow fast, network-free regression tests.
 */
export async function githubGet(endpoint, {
  paginate = false, invoke = ghInvoke,
  wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  maxAttempts = 3,
} = {}) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const response = await invoke(endpoint, { paginate });
    if (!response.error && response.status === 0) {
      let parsed;
      try {
        parsed = JSON.parse(response.stdout);
      }
      catch {
        throw new Error('Invalid JSON from GitHub API: ' + endpoint);
      }
      return paginate ? parsed.flat() : parsed;
    }
    const stderr = response.stderr?.trim()
        || response.error?.message
        || 'unknown failure';
    const transient = /\bHTTP\s+(502|503|504)\b/.test(stderr);
    if (!transient || attempt >= maxAttempts) {
      const error = new Error('GitHub read failed for ' + endpoint +
          ' (attempt ' + attempt + '/' + maxAttempts + '): ' + stderr);
      const code = /\bHTTP\s+(\d{3})\b/.exec(stderr);
      error.httpStatus = code ? Number(code[1]) : null;
      throw error;
    }
    await wait(500 * (2 ** (attempt - 1)));
  }
}
