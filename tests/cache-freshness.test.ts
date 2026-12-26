import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// A deploy that a phone never sees is not a deploy. These tests hold the two
// things that made that happen: a service worker cache with a version that
// never moved, and HTML that the browser was allowed to keep.

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const sw = readFileSync(`${ROOT}public/sw.js`, 'utf8');
const config = JSON.parse(readFileSync(`${ROOT}vercel.json`, 'utf8'));

test('the shell cache carries a version that is not the first one', () => {
  const name = /const CACHE = '([^']+)'/.exec(sw)?.[1] ?? '';
  // The cache is named for the app it belongs to, so a device holding the old
  // worker's cache is told, by the name alone, that it is not this app's cache.
  assert.match(name, /^tersok-shell-v(\d+)$/, `the cache is versioned: ${name}`);
  const version = Number(/v(\d+)$/.exec(name)![1]);
  // v1 is the version that kept a two-design-old shell on a phone and ignored
  // every deploy. v3 is where the Tersok shell and its install icons landed.
  assert.ok(version >= 3, `the cache version moved past the old one, found ${name}`);
});

test('the new worker takes over at once and drops every cache it does not own', () => {
  assert.match(sw, /self\.skipWaiting\(\)/, 'a new worker does not wait for every tab to close');
  assert.match(sw, /self\.clients\.claim\(\)/, 'it takes the open pages');
  assert.match(sw, /keys\.filter\(/, 'activate deletes the caches it does not own');
  assert.match(sw, /caches\.delete\(key\)/, 'and deletes them for real');
});

test('the shell and the worker are never cached by the browser, the assets always are', () => {
  const rule = (source: string) => {
    const entry = (config.headers ?? []).find((h: { source: string }) => h.source === source);
    return entry?.headers?.find((h: { key: string }) => h.key.toLowerCase() === 'cache-control')?.value ?? '';
  };
  for (const source of ['/', '/index.html', '/sw.js']) {
    assert.match(rule(source), /no-cache/, `${source} must be revalidated`);
  }
  assert.match(rule('/assets/(.*)'), /immutable/, 'a hashed asset never changes under its name');
  assert.match(rule('/assets/(.*)'), /max-age=31536000/, 'a hashed asset is cached for a year');
});
