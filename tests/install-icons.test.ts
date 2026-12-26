// The install icons are what a phone shows on the home screen, in the install
// card and in the app switcher. A 200 from the server proves the file is there
// and nothing about what it draws: these checks read the manifest, then the
// pixels, so an old logo cannot come back by sitting behind the same URL.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = join(ROOT, 'public');

type Icon = { src: string; sizes: string; type: string; purpose?: string };

const manifest = JSON.parse(readFileSync(join(PUBLIC, 'manifest.webmanifest'), 'utf8')) as {
  name: string;
  short_name: string;
  theme_color: string;
  icons: Icon[];
};

/** The file a manifest src points at, with its cache-busting query removed. */
function fileFor(src: string): string {
  const path = src.split('?')[0];
  return join(PUBLIC, path.replace(/^\//, ''));
}

function pillow(): boolean {
  try {
    execFileSync('python3', ['-c', 'import PIL'], { stdio: 'pipe' });
    return true;
  } catch {
    return false;
  }
}

/** Size, and how much of the picture is brand green versus the old navy shield. */
function inspect(file: string): { width: number; height: number; green: number; navy: number; white: number } {
  const out = execFileSync('python3', ['-c', `
import json
from PIL import Image
im = Image.open(${JSON.stringify(file)}).convert('RGBA')
green = navy = white = 0
for r, g, b, a in im.getdata():
    if a < 200:
        continue
    if g > 100 and g - r > 40 and g - b > 20:
        green += 1
    if b > 60 and b - g > 20 and r < 90:
        navy += 1
    if r > 200 and g > 200 and b > 200:
        white += 1
print(json.dumps({'width': im.width, 'height': im.height, 'green': green, 'navy': navy, 'white': white}))
`], { encoding: 'utf8' });
  return JSON.parse(out);
}

test('the manifest names the app Tersok and carries the dark ground', () => {
  assert.equal(manifest.name, 'Tersok');
  assert.equal(manifest.short_name, 'Tersok');
  assert.equal(manifest.theme_color.toLowerCase(), '#070b0f');
});

test('every install icon exists at the size the manifest claims', () => {
  assert.ok(manifest.icons.length >= 3, 'the manifest lists the install icons');
  const has = new Set(manifest.icons.map((i) => i.purpose ?? 'any'));
  assert.ok(has.has('any'), 'an any-purpose icon is listed');
  assert.ok(has.has('maskable'), 'a maskable cut is listed, or Android crops the shield');
  for (const icon of manifest.icons) {
    const file = fileFor(icon.src);
    assert.ok(existsSync(file), `${icon.src} is a file in public/`);
    if (!pillow()) continue;
    const [w, h] = icon.sizes.split('x').map((n) => Number(n));
    const seen = inspect(file);
    assert.equal(seen.width, w, `${icon.src} is ${w} wide`);
    assert.equal(seen.height, h, `${icon.src} is ${h} tall`);
  }
});

test('every install icon is the green Tersok shield, never the old navy one', () => {
  if (!pillow()) return;
  for (const icon of manifest.icons) {
    const seen = inspect(fileFor(icon.src));
    assert.ok(seen.green > 1000, `${icon.src} is drawn in the brand green (${seen.green} pixels)`);
    assert.equal(seen.navy, 0, `${icon.src} carries no navy from the old shield (${seen.navy} pixels)`);
  }
});

test('the maskable cut keeps the shield inside the safe circle', () => {
  if (!pillow()) return;
  const maskable = manifest.icons.find((i) => i.purpose === 'maskable');
  assert.ok(maskable, 'a maskable icon is listed');
  const out = execFileSync('python3', ['-c', `
import json
from PIL import Image
im = Image.open(${JSON.stringify(fileFor(maskable!.src))}).convert('RGBA')
w, h = im.size
box = im.getbbox()
green = [p for p in im.getdata() if p[3] > 200 and p[1] > 100 and p[1] - p[0] > 40]
xs = [i % w for i, p in enumerate(im.getdata()) if p[3] > 200 and p[1] > 100 and p[1] - p[0] > 40]
ys = [i // w for i, p in enumerate(im.getdata()) if p[3] > 200 and p[1] > 100 and p[1] - p[0] > 40]
print(json.dumps({'w': w, 'h': h, 'minx': min(xs), 'maxx': max(xs), 'miny': min(ys), 'maxy': max(ys), 'n': len(green)}))
`], { encoding: 'utf8' });
  const seen = JSON.parse(out) as { w: number; h: number; minx: number; maxx: number; miny: number; maxy: number; n: number };
  // Android crops a maskable icon to a circle of 80% of its width, and a launcher
  // may crop tighter. The drawn shield has to sit inside that circle.
  const radius = 0.4 * seen.w;
  const cx = seen.w / 2;
  const cy = seen.h / 2;
  for (const [x, y] of [[seen.minx, seen.miny], [seen.maxx, seen.miny], [seen.minx, seen.maxy], [seen.maxx, seen.maxy]]) {
    const d = Math.hypot(x - cx, y - cy);
    assert.ok(d <= radius, `the shield's corner (${x},${y}) sits ${Math.round(d)}px from the centre, inside ${Math.round(radius)}px`);
  }
});

test('the icon URLs are versioned, so a phone cannot keep an old bitmap', () => {
  for (const icon of manifest.icons) {
    assert.match(icon.src, /\?v=\d+$/, `${icon.src} carries a version query`);
  }
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  const apple = /<link rel="apple-touch-icon"[^>]*href="([^"]+)"/.exec(html);
  assert.ok(apple, 'index.html points at an apple touch icon');
  assert.match(apple[1], /\?v=\d+/, 'the apple touch icon carries a version query');
  const file = join(PUBLIC, apple[1].split('?')[0].replace(/^\//, ''));
  assert.ok(existsSync(file), `${apple[1]} is a file in public/`);
  if (pillow()) {
    const seen = inspect(file);
    assert.equal(seen.width, 180, 'the apple touch icon is 180 wide');
    assert.equal(seen.height, 180, 'the apple touch icon is 180 tall');
    assert.ok(seen.green > 1000, 'the apple touch icon is the green shield');
  }
  // iOS asks for /apple-touch-icon.png when a page does not name one; the root
  // copy means that probe never lands on the app's HTML.
  const root = join(PUBLIC, 'apple-touch-icon.png');
  assert.ok(existsSync(root), 'a root apple-touch-icon.png exists');
  if (pillow()) assert.ok(inspect(root).green > 1000, 'the root apple touch icon is the green shield');
});

test('the service worker cache is named after Tersok and carries the new icon', () => {
  const sw = readFileSync(join(PUBLIC, 'sw.js'), 'utf8');
  assert.equal(/const CACHE = 'sussbury-shell/.test(sw), false, 'the shell cache no longer carries the old name');
  assert.match(sw, /const CACHE = 'tersok-shell-v\d+';/, 'the shell cache is named for Tersok');
  assert.match(sw, /title: 'Tersok'/, 'a notification with no payload still says Tersok');
  assert.match(sw, /icon: '\/icons\/icon-192\.png\?v=\d+'/, 'the notification icon is the versioned one');
});
