import assert from 'node:assert/strict';
import { test } from 'node:test';
import { githubGet } from '../lib/github-metrics-client.mjs';

const response = (
    status,
    stdout = '[]',
    stderr = ''
) => ({ status, stdout, stderr });
test('transient GitHub HTTP 502/503 retries with bounded backoff', async () => {
  const calls = [];
  const waits = [];
  const invoke = async (endpoint, options) => {
    calls.push([endpoint, options]);
    return calls.length === 1 ? response(
        1,
        '',
        'gh: Server Error (HTTP 502)'
    )
        : calls.length === 2 ? response(
            1,
            '',
            'gh: Service Unavailable (HTTP 503)'
        )
            : response(0, '[[{"id":1}],[{"id":2}]]');
  };
  const rows = await githubGet('repos/example/pr/reviews', {
      paginate: true, invoke, wait: async (delay) => {
        waits.push(delay);
      },
  });
  assert.deepEqual(rows, [{ id: 1 }, { id: 2 }]);
  assert.equal(calls.length, 3);
  assert.deepEqual(waits, [500, 1000]);
  assert.deepEqual(calls[0][1], { paginate: true });
});

test('HTTP 403, 429 and permanent 404 are not blindly retried', async () => {
  for (const status of [403, 429, 404]) {
    let calls = 0;
    await assert.rejects(() => githubGet('repos/example', {
        invoke: async () => {
          calls++;
          return response(
              1,
              '',
            'HTTP ' + status
          );
        },
        wait:   async () => {
          throw Error('must not wait');
        },
    }), (error) => {
      assert.match(error.message, /GitHub read failed/);
      assert.equal(error.httpStatus, status);
      return true;
    });
    assert.equal(calls, 1);
  }
});

test('retries are bounded and success preserves the ordinary response shape', async () => {
  let attempts = 0;
  await assert.rejects(() => githubGet('a', {
      invoke: () => {
        attempts++;
        return response(
            1,
            '',
            'HTTP 504'
        );
      },
      wait:   async () => {},
  }), /attempt 3\/3/);
  assert.equal(attempts, 3);
  assert.deepEqual(await githubGet('b', { invoke: () => response(0, '{"ok":true}') }), { ok: true });
  await assert.rejects(() => githubGet('c', { invoke: () => response(0, '{') }), /Invalid JSON/);
});
