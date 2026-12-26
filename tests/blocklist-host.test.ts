// The phone's blocklist has to be reachable without the repository being public.
//
// It used to be fetched from raw.githubusercontent.com, which answers only while
// the repository is public. The repository is private now, so the list is
// served from the app's own host - the one the API already uses - and this test
// holds the two halves of that: the file exists where the web build can serve
// it, and it is the same list the repository keeps.

import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

test('the blocklist is served from the app host, not from GitHub', (t) => {
  // The Android source lives on its own branch; on the web branch there is no
  // Java to read, and the served copy below is what this branch owns.
  const javaPath = join(ROOT, 'android/app/java/app/tersok/guard/Blocklist.java');
  if (!existsSync(javaPath)) {
    t.skip('the Android source is not on this branch');
    return;
  }
  const java = readFileSync(javaPath, 'utf8');
  assert.ok(!java.includes('raw.githubusercontent.com'), 'the phone must not depend on a public repository');
  assert.match(java, /URL\s*=\s*Api\.BASE\s*\+\s*"\/blocklist\/list\.csv"/, 'the list comes from the app host');
});

test('the served copy is the repository list, byte for byte', () => {
  const repo = readFileSync(join(ROOT, 'blocklist/list.csv'));
  const served = readFileSync(join(ROOT, 'public/blocklist/list.csv'));
  assert.ok(statSync(join(ROOT, 'public/blocklist/list.csv')).size > 1000, 'the served list is not empty');
  assert.equal(served.length, repo.length, 'the served copy has the same length');
  assert.ok(served.equals(repo), 'the served copy is identical to blocklist/list.csv');
});
