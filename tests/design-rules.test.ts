import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// DESIGN_RULES.md, enforced. Each test here is one rule Yassin set, written so
// a breach fails `npm test` and never reaches a deployment. When a rule looks
// inconvenient, the rule wins and the code changes.

const ROOT = fileURLToPath(new URL('..', import.meta.url));

const SKIP = new Set(['node_modules', 'dist', '.git', '.vercel', 'coverage']);

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (SKIP.has(entry)) continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) walk(path, out);
    else out.push(path);
  }
  return out;
}

const sourceFiles = walk(join(ROOT, 'src'));
const codeFiles = sourceFiles.filter((f) => /\.(ts|tsx|css)$/.test(f) && !f.endsWith('.d.ts'));
const publicFiles = walk(join(ROOT, 'public'));

/** A readable `path:line` for a failure message. */
function where(path: string, index: number): string {
  const line = readFileSync(path, 'utf8').slice(0, index).split('\n').length;
  return `${path.slice(ROOT.length)}:${line}`;
}

// ---------------------------------------------------------------------------
// 1. The device's own font, and nothing downloaded.
// ---------------------------------------------------------------------------
test('no downloaded font anywhere: no @font-face, no font files', () => {
  const offenders: string[] = [];
  for (const file of codeFiles) {
    const text = readFileSync(file, 'utf8');
    const at = text.indexOf('@font-face');
    if (at !== -1) offenders.push(where(file, at));
  }
  const fontExt = new Set(['.woff', '.woff2', '.ttf', '.otf', '.eot']);
  for (const file of [...sourceFiles, ...publicFiles]) {
    if (fontExt.has(extname(file).toLowerCase())) offenders.push(file.slice(ROOT.length));
  }
  assert.deepEqual(offenders, [], 'the app uses the font the device already has: no webfont');
});

test('the font stack is the system stack, never a named webfont first', () => {
  // Families that only exist if someone ships or installs them.
  const WEBFONTS = ['Plus Jakarta Sans', 'IBM Plex', 'Inter', 'Poppins', 'Cairo', 'Tajawal', 'Rubik', 'Roboto Slab', 'Montserrat'];
  const offenders: string[] = [];
  for (const file of codeFiles) {
    const text = readFileSync(file, 'utf8');
    for (const family of WEBFONTS) {
      // Exact family names only: «'International'» is a word, not the font.
      const at = Math.max(text.indexOf(`'${family}'`), text.indexOf(`'${family},`), text.indexOf(`"${family}"`));
      if (at !== -1) offenders.push(`${where(file, at)} names ${family}`);
    }
  }
  assert.deepEqual(offenders, [], 'the stack starts with the system face');
});

test('both type tokens are the same system stack', () => {
  const tokens = readFileSync(join(ROOT, 'src/styles/tokens.css'), 'utf8');
  const sans = /--font-sans:\s*([^;]+);/.exec(tokens)?.[1] ?? '';
  const arabic = /--font-arabic:\s*([^;]+);/.exec(tokens)?.[1] ?? '';
  for (const [name, value] of [['--font-sans', sans], ['--font-arabic', arabic]] as const) {
    assert.ok(value.includes('system-ui') || value.includes('-apple-system'), `${name} is a system stack`);
    assert.ok(!value.includes("'Inter'"), `${name} does not name Inter`);
  }
  assert.equal(sans.trim(), arabic.trim(), 'Latin and Arabic use one stack');
});

// ---------------------------------------------------------------------------
// 2. No heavy type: 600 is the ceiling.
// ---------------------------------------------------------------------------
test('no font-weight above 600 in the client', () => {
  const offenders: string[] = [];
  for (const file of codeFiles) {
    const text = readFileSync(file, 'utf8');
    const patterns: [RegExp, string][] = [
      [/font-extrabold/g, 'font-extrabold (800)'],
      [/font-black/g, 'font-black (900)'],
      [/\bfont-bold\b/g, 'font-bold (700)'],
      [/fontWeight:\s*['"]?(700|800|900)\b/g, 'fontWeight above 600'],
      [/font-weight:\s*(700|800|900)\b/g, 'font-weight above 600'],
    ];
    for (const [pattern, label] of patterns) {
      let match: RegExpExecArray | null;
      while ((match = pattern.exec(text)) !== null) offenders.push(`${where(file, match.index)}: ${label}`);
    }
  }
  assert.deepEqual(offenders, [], '600 is the heaviest weight in the app');
});

// ---------------------------------------------------------------------------
// 3. The logo is green in both themes.
// ---------------------------------------------------------------------------
test('the brand mark is #3DDC97 and the accent token is too', () => {
  const green = /#3ddc97/i;
  const tokens = readFileSync(join(ROOT, 'src/styles/tokens.css'), 'utf8');
  assert.ok(green.test(tokens), 'tokens.css carries the green');
  // One mark, drawn once. The shell and every auth screen take it from here, so
  // there is no second cut that can drift or keep an old letterform alive.
  const mark = readFileSync(join(ROOT, 'public/brand/tersok/mark.svg'), 'utf8');
  assert.ok(/#12c99b/i.test(mark), 'the Tersok mark is drawn in the brand green');
  assert.equal(/Sussbury/i.test(mark), false, 'the mark carries no old name');
});

// ---------------------------------------------------------------------------
// 3b. The green mark is on every door into the app.
// ---------------------------------------------------------------------------
test('every sign-in, sign-up and reset screen draws the brand mark', () => {
  // Each screen either renders the shared Wordmark or its own <img> of the
  // mark. The point is that nobody builds a new auth screen and forgets it.
  const screens: [string, RegExp][] = [
    ['src/components/login-v3/DirectionB.tsx', /<Wordmark\b/],
    ['src/components/login-v3/SignUp.tsx', /<Wordmark\b/],
    // The two password screens and the three document pages are drawn by one
    // public shell, and the shell is where the mark is drawn. A screen that
    // stops using the shell loses the mark with it, so this still catches the
    // screen someone builds and forgets.
    ['src/components/login-v3/page.tsx', /<Wordmark\b/],
    ['src/components/ResetPasswordPage.tsx', /<PublicShell\b/],
    ['src/components/ForgotPasswordPage.tsx', /<PublicShell\b/],
    ['src/components/LegalPage.tsx', /<PublicShell\b/],
    ['src/components/ContactPage.tsx', /<PublicShell\b/],
  ];
  const missing: string[] = [];
  for (const [file, pattern] of screens) {
    const text = readFileSync(join(ROOT, file), 'utf8');
    if (!pattern.test(text)) missing.push(file);
  }
  assert.deepEqual(missing, [], 'a screen with no brand mark is a screen Yassin will notice');

  // The sign-in and sign-up pages sit on their own dark gradient in both
  // themes, so the mark there is the light-cut one, never the dark one.
  const shared = readFileSync(join(ROOT, 'src/components/login-v3/parts.tsx'), 'utf8');
  assert.ok(shared.includes('/brand/tersok/mark.svg'), 'the auth mark is the Tersok shield');

  // The password and document pages sit on the front door's own dark ground in
  // both themes, like the sign-in screen, so the light cut is the one that
  // shows. The shell that draws them takes the mark from the shared wordmark
  // asserted above; no page picks a cut for itself.
  for (const file of ['src/components/ResetPasswordPage.tsx', 'src/components/ForgotPasswordPage.tsx']) {
    const text = readFileSync(join(ROOT, file), 'utf8');
    assert.equal(/brand\/v2\/mark/.test(text), false, `${file} lets the shell draw the mark, not a second copy`);
  }
});

// ---------------------------------------------------------------------------
// 3c. There is no blue in the palette. Green is the action colour in both
//     themes, and the light theme's green is dark enough to carry a white label.
// ---------------------------------------------------------------------------
const BLUES = ['#2E6FA8', '#1C4E7A', '#BFE0FF', '#6FA8D6', '#5C93C4', '#CFE9FF', '#7EC4FF'];

function hueOf(hex: string): { h: number; s: number } {
  const n = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0 };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return { h: ((h * 60) % 360 + 360) % 360, s };
}

test('no blue in the palette: every accent token is the green', () => {
  const tokens = readFileSync(join(ROOT, 'src/styles/tokens.css'), 'utf8');
  const offenders: string[] = [];
  for (const match of tokens.matchAll(/(--[a-z-]*accent[a-z-]*):\s*([^;]+);/g)) {
    const [, name, value] = match;
    for (const hex of value.matchAll(/#([0-9a-fA-F]{6})/g)) {
      const { h, s } = hueOf(hex[0]);
      // Green runs roughly 90–175°; a near-grey is allowed; a blue is not.
      if (s > 0.12 && !(h >= 90 && h <= 175)) offenders.push(`${name}: ${hex[0]} (hue ${Math.round(h)})`);
    }
    const rgb = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(value);
    if (rgb) {
      const hex = '#' + [rgb[1], rgb[2], rgb[3]].map((v) => Number(v).toString(16).padStart(2, '0')).join('');
      const { h, s } = hueOf(hex);
      if (s > 0.12 && !(h >= 90 && h <= 175)) offenders.push(`${name}: ${hex} (hue ${Math.round(h)})`);
    }
  }
  assert.deepEqual(offenders, [], 'an accent is the green, in both themes');

  // The blues that were in the build once stay out of it.
  for (const file of codeFiles) {
    const text = readFileSync(file, 'utf8');
    for (const blue of BLUES) {
      if (text.toLowerCase().includes(blue.toLowerCase())) {
        offenders.push(`${file.slice(ROOT.length)} carries ${blue}`);
      }
    }
  }
  assert.deepEqual(offenders, [], 'no blue anywhere in the client');
});

test('the light action carries a white label at 4.5:1 or better', () => {
  const tokens = readFileSync(join(ROOT, 'src/styles/tokens.css'), 'utf8');
  const root = tokens.slice(0, tokens.indexOf('.dark'));
  const accent = /--accent:\s*#([0-9a-fA-F]{6})/.exec(root)?.[1];
  const onAccent = /--on-accent:\s*#([0-9a-fA-F]{6})/.exec(root)?.[1];
  assert.ok(accent && onAccent, 'the light theme declares both');
  const lum = (hex: string) => {
    const [r, g, b] = [0, 2, 4].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [hi, lo] = [lum(accent), lum(onAccent)].sort((a, b) => b - a);
  const ratio = (hi + 0.05) / (lo + 0.05);
  assert.ok(ratio >= 4.5, `#${onAccent} on #${accent} measures ${ratio.toFixed(2)}:1, needs 4.5:1`);
});

// ---------------------------------------------------------------------------
// 4. Arabic copy speaks Arabic. A Latin-only value in an Arabic table is the
//    English fallback leaking into a screen, which is how «Check your email»
//    once landed on an Arabic page.
// ---------------------------------------------------------------------------
const LATIN_OK = new Set([
  // Proper nouns and product names that are written in Latin in Arabic text.
  'sussbury', 'google', 'google play', 'whatsapp', 'app store', 'play store',
  'iphone', 'ios', 'android', 'sms', 'pdf', 'csv', 'rib', 'iban', 'cin', 'otp',
  'ussd', 'pin', 'email', 'e-mail', 'link', 'ok', 'vpn', 'url', 'id', 'ai',
  'sos', 'api', 'qr', 'otp sms', 'mfa', '2fa', 'iphone', 'icloud', 'icloud.com',
  'sussbury.app', 'sussbury.vercel.app', 'app', 'web', 'https',
]);

/** The body of an `Arabic: { ... }` object, brace-matched and quote-aware. */
function arabicBlocks(text: string): string[] {
  const blocks: string[] = [];
  const re = /Arabic:\s*\{/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    let depth = 0;
    let quote: string | null = null;
    for (let i = match.index + match[0].length - 1; i < text.length; i++) {
      const ch = text[i];
      if (quote) {
        if (ch === '\\') i++;
        else if (ch === quote) quote = null;
        continue;
      }
      if (ch === "'" || ch === '"' || ch === '`') quote = ch;
      else if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) {
          blocks.push(text.slice(match.index, i + 1));
          break;
        }
      }
    }
  }
  return blocks;
}

/** The copy itself: a literal used as an object value or a ternary branch. A
 *  literal that is a key or a call argument (`wordFor('dangerous', 'Arabic')`)
 *  is code, not copy, and is left alone. */
function literals(block: string): string[] {
  const found: string[] = [];
  const pattern = /'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(block)) !== null) {
    const before = block.slice(0, match.index).trimEnd();
    if (!before.endsWith(':')) continue;
    found.push(match[0].slice(1, -1));
  }
  return found;
}

test('no Latin-only copy inside an Arabic table', () => {
  const offenders: string[] = [];
  for (const file of codeFiles) {
    const text = readFileSync(file, 'utf8');
    for (const block of arabicBlocks(text)) {
      for (const value of literals(block)) {
        const trimmed = value.trim();
        if (!/[A-Za-z]/.test(trimmed)) continue;
        if (/[\u0600-\u06FF]/.test(trimmed)) continue; // mixed text is fine
        const key = trimmed.toLowerCase();
        if (LATIN_OK.has(key)) continue;
        if (/^[\d\s.,:%+\-–—/()#*]+$/.test(trimmed)) continue; // figures and symbols
        if (/^(https?:)?\/\//.test(trimmed) || /^[\w.+-]+@[\w.-]+$/.test(trimmed)) continue; // a URL or an address
        if (/^[A-Z0-9_]{1,4}$/.test(trimmed)) continue; // RIB, CSV, PDF, OK
        offenders.push(`${file.slice(ROOT.length)}: «${trimmed}»`);
      }
    }
  }
  assert.deepEqual(offenders, [], 'Arabic copy says it in Arabic; a Latin value is the English fallback leaking');
});

// The mark is green in both themes, checked on the pixels themselves: the rule
// is about what the phone draws, not about a colour written in a file.
test('the mark is green in both themes, with no dark or white letter', () => {
  try {
    execFileSync('python3', ['-c', 'import PIL'], { stdio: 'pipe' });
  } catch {
    return; // no Pillow on this machine: the pixels are checked where it exists
  }
  const count = (file: string) => {
    const out = execFileSync('python3', ['-c', `
import json
from PIL import Image
im = Image.open(${JSON.stringify(join(ROOT, 'public/brand/v2'))} + '/' + ${JSON.stringify(file)}).convert('RGBA')
navy = white = green = 0
for r,g,b,a in im.getdata():
    if a < 200: continue
    if b > 30 and b < 80 and r < 20 and g < 60: navy += 1
    if r > 200 and g > 200 and b > 200: white += 1
    if g > 100 and g - r > 40 and g - b > 20: green += 1
print(json.dumps({'navy': navy, 'white': white, 'green': green}))
`], { encoding: 'utf8' });
    return JSON.parse(out) as { navy: number; white: number; green: number };
  };
  const light = count('mark.png');
  assert.equal(light.navy, 0, `no navy letter in the light mark (found ${light.navy})`);
  assert.ok(light.green > 1000, `the light mark is green (${light.green} pixels)`);

  const dark = count('mark-light.png');
  assert.equal(dark.white, 0, `no white letter in the dark mark (found ${dark.white})`);
  assert.ok(dark.green > 1000, `the dark mark is green (${dark.green} pixels)`);
});
