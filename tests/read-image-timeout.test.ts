import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { readBody, withDeadline } from '../api/read-image.ts';

// The fault these tests exist for (23 Dec 2026): a phone on a weak link uploaded
// the header of a picture and then stopped. Nothing ended the request, the
// function waited, and the person got no answer at all — measured: 95 seconds of
// silence. The reader now gives up on a dead upload and on a reading that runs
// long, and both answers are its own JSON.

function fakeRequest() {
  const req = new EventEmitter() as EventEmitter & { destroy: () => void; destroyed: boolean };
  req.destroyed = false;
  req.destroy = () => {
    req.destroyed = true;
  };
  return req;
}

test('an upload that stops arriving is refused instead of waited on', async () => {
  const req = fakeRequest();
  const started = Date.now();
  const promise = readBody(req as never, 120);
  // Two kilobytes of a seventy-kilobyte picture, and then silence.
  req.emit('data', Buffer.alloc(2048));
  await assert.rejects(promise, /stalled/);
  const waited = Date.now() - started;
  assert.ok(waited < 2000, `it gave up quickly (${waited}ms)`);
  assert.equal(req.destroyed, true, 'the dead connection is closed');
});

test('a whole picture still arrives, byte for byte', async () => {
  const req = fakeRequest();
  const promise = readBody(req as never, 500);
  req.emit('data', Buffer.from([1, 2, 3]));
  req.emit('data', Buffer.from([4, 5]));
  req.emit('end');
  const body = await promise;
  assert.deepEqual([...body], [1, 2, 3, 4, 5]);
});

test('a body over the limit is refused as too large, not as a stall', async () => {
  const req = fakeRequest();
  const promise = readBody(req as never, 500);
  req.emit('data', Buffer.alloc(4 * 1024 * 1024 + 1));
  await assert.rejects(promise, /too-large/);
});

test('a reading that runs long answers with the function’s own value', async () => {
  const never = new Promise<string>(() => undefined);
  const started = Date.now();
  const value = await withDeadline(never, 80, () => 'late');
  assert.equal(value, 'late');
  assert.ok(Date.now() - started < 1000, 'the deadline is what ended the wait');
});

test('a reading that finishes first keeps its own answer', async () => {
  const value = await withDeadline(Promise.resolve('read'), 500, () => 'late');
  assert.equal(value, 'read');
});

test('a reading that throws is not turned into a timeout', async () => {
  await assert.rejects(withDeadline(Promise.reject(new Error('engine died')), 500, () => 'late'), /engine died/);
});

// The real case, not only the dead one: a phone on a slow link sends a large
// picture in small pieces. 400 KB at 76 KB/s takes about five seconds, and the
// guard must let it through: it measures silence, not the total time.
test('a big picture arriving slowly is accepted, not refused', async () => {
  const req = fakeRequest();
  const promise = readBody(req as never, 300);
  const chunk = Buffer.alloc(20_000, 7);
  for (let i = 0; i < 20; i++) {
    req.emit('data', chunk);
    await new Promise((r) => setTimeout(r, 25));
  }
  req.emit('end');
  const body = await promise;
  assert.equal(body.length, 400_000, 'every byte of the slow upload arrived');
});
