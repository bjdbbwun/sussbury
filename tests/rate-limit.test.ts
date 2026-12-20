import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { clientIp, createRateLimiter } from '../rate-limit.ts';

// The limiter has to mean the same thing on every instance. The count lives in
// Postgres; the process keeps a fallback and a cheap gate in front of it.

function makeRes() {
  const state = { status: 200, headers: {} as Record<string, string>, body: null as unknown };
  const res = {
    setHeader(name: string, value: string) { state.headers[name] = value; },
    status(code: number) {
      state.status = code;
      return { json(body: unknown) { state.body = body; } };
    },
  };
  return { res, state };
}

const req = (ip: string) => ({ headers: { 'x-real-ip': ip }, socket: { remoteAddress: ip } });

test('the shared counter decides, not the process', async () => {
  const calls: string[] = [];
  const limiter = createRateLimiter({
    windowMs: 60_000,
    max: 120,
    keyPrefix: 'api',
    rpc: async (bucket) => { calls.push(bucket); return 121; },
  });
  const { res, state } = makeRes();
  let nexted = false;
  await limiter(req('203.0.113.9'), res, () => { nexted = true; });
  assert.equal(nexted, false);
  assert.equal(state.status, 429);
  assert.equal(state.headers['Retry-After'], '60');
  assert.deepEqual(calls, ['api:203.0.113.9']);
});

test('a fresh instance still sees the shared count', async () => {
  // A second limiter object is a second process: its local map is empty, and it
  // must still refuse because the database already counted this address.
  const limiter = createRateLimiter({ windowMs: 60_000, max: 3, keyPrefix: 'api', rpc: async () => 4 });
  const { res, state } = makeRes();
  await limiter(req('198.51.100.4'), res, () => undefined);
  assert.equal(state.status, 429);
});

test('under the limit goes through, and different addresses are separate buckets', async () => {
  const seen: string[] = [];
  const limiter = createRateLimiter({
    windowMs: 60_000,
    max: 120,
    keyPrefix: 'api',
    rpc: async (bucket) => { seen.push(bucket); return 1; },
  });
  for (const ip of ['198.51.100.1', '198.51.100.2']) {
    const { res, state } = makeRes();
    let nexted = false;
    await limiter(req(ip), res, () => { nexted = true; });
    assert.equal(nexted, true);
    assert.equal(state.status, 200);
  }
  assert.deepEqual(seen, ['api:198.51.100.1', 'api:198.51.100.2']);
});

test('when the database will not answer, the process still counts', async () => {
  const limiter = createRateLimiter({
    windowMs: 60_000,
    max: 2,
    keyPrefix: 'api',
    rpc: async () => { throw new Error('database down'); },
  });
  const verdicts: number[] = [];
  for (let index = 0; index < 3; index += 1) {
    const { res, state } = makeRes();
    await limiter(req('198.51.100.7'), res, () => undefined);
    verdicts.push(state.status);
  }
  assert.deepEqual(verdicts, [200, 200, 429]);
});

test('an abusive caller is stopped before the database is written to', async () => {
  let calls = 0;
  const limiter = createRateLimiter({
    windowMs: 60_000,
    max: 2,
    keyPrefix: 'api',
    rpc: async () => { calls += 1; return 1; },
  });
  for (let index = 0; index < 7; index += 1) {
    const { res } = makeRes();
    await limiter(req('198.51.100.8'), res, () => undefined);
  }
  // Three times the limit is the gate: the first six requests ask the database,
  // the seventh does not.
  assert.equal(calls, 6);
});

test('the address is the one the edge saw, not the one the caller wrote', () => {
  assert.equal(clientIp({ headers: { 'x-real-ip': '203.0.113.5', 'x-forwarded-for': '1.2.3.4' } }), '203.0.113.5');
  assert.equal(clientIp({ headers: { 'x-forwarded-for': '1.2.3.4, 10.0.0.1' } }), '1.2.3.4');
  assert.equal(clientIp({ headers: {}, socket: { remoteAddress: '127.0.0.1' } }), '127.0.0.1');
});

test('the app counts in Postgres through the one function, not in a Map of its own', () => {
  const app = readFileSync(fileURLToPath(new URL('../app.ts', import.meta.url)), 'utf8');
  assert.match(app, /rate_limit_hit/);
  assert.equal((app.match(/createRateLimiter\(/g) ?? []).length, 3, 'the api, money and domain-age limiters');
  assert.equal(app.includes('new Map<string, { count: number; resetTime: number }>()'), false);
});
