// Where the app comes from.
//
// The phone's number list and the APK itself used to be reachable through
// raw.githubusercontent.com on the project's own repository. That breaks the day
// the repository is not public, and it breaks silently: the phone keeps a list
// that never updates and a download link that answers 404. Everything the app
// needs is served from the app's own host, and these checks keep it that way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const APK = join(ROOT, 'public/download/tersok-2.0.0.apk');

test('no shipped file takes a resource from raw.githubusercontent', () => {
  // Third-party feeds live in the database migrations, not in what the app
  // fetches, and they belong to other people's public repositories.
  let out = '';
  try {
    out = execFileSync('git', ['grep', '-n', 'raw.githubusercontent.com', '--',
      'src', 'api', 'app.ts', 'public', 'index.html'], { cwd: ROOT, encoding: 'utf8' }).trim();
  } catch {
    out = ''; // git grep exits 1 when nothing matches, which is the answer we want
  }
  assert.equal(out, '', `nothing we serve comes from a repository we could make private:\n${out}`);
});

test('the APK is served from the site, not from a repository', () => {
  assert.ok(existsSync(APK), 'the built APK sits in public/download/');
  assert.ok(statSync(APK).size > 200_000, 'the file is an APK, not a placeholder');
  const bytes = readFileSync(APK).subarray(0, 4).toString('latin1');
  assert.equal(bytes.slice(0, 2), 'PK', 'an APK is a zip');
  const zip = execFileSync('python3', ['-c', `
import zipfile, json
z = zipfile.ZipFile(${JSON.stringify(APK)})
names = z.namelist()
print(json.dumps({'manifest': 'AndroidManifest.xml' in names, 'count': len(names)}))
`], { encoding: 'utf8' });
  const seen = JSON.parse(zip);
  assert.ok(seen.manifest, 'the archive carries an AndroidManifest.xml');
  assert.ok(seen.count > 10, 'the archive has the app in it');
});

test('the android source takes its number list from the app host', (t) => {
  const javaPath = join(ROOT, 'android/app/java/app/tersok/guard/Blocklist.java');
  // The Android tree lives on its own branch; on the web branch there is no
  // Java to read, and a test that reads a file this branch does not carry fails
  // the deploy for the wrong reason.
  if (!existsSync(javaPath)) {
    t.skip('no android tree on this branch');
    return;
  }
  const java = readFileSync(javaPath, 'utf8');
  assert.match(java, /Api\.BASE \+ "\/blocklist\/list\.csv"/, 'the list comes from the app host');
  assert.equal(/raw\.githubusercontent/.test(java), false, 'and never from a repository');
});
