#!/usr/bin/env node
// ---------------------------------------------------------------------------
// Verify a Sussbury deploy.
//
// Everything here was green before the deploy and must stay green after it.
// Nothing is written to the app: the two accounts it makes are throwaway, and
// they are deleted again before it exits, whatever happened.
//
//   SUSSBURY_URL=https://sussbury.vercel.app \
//   SUPABASE_SERVICE_ROLE_KEY=... \
//   node scripts/verify-post-deploy.mjs
//
// Env:
//   SUSSBURY_URL                 default https://sussbury.vercel.app
//   SUPABASE_URL                 default https://hiyaggqmnshuaypafucu.supabase.co
//   SUPABASE_SERVICE_ROLE_KEY    required for the account rows (owner 403, family path).
//                                Without it those rows print SKIP, not PASS.
//   SUPABASE_ANON_KEY            optional; read from the app's own bundle when absent.
//
// Exit code is the number of failed checks, capped at 1 by the shell convention.
// ---------------------------------------------------------------------------

import { inflateSync } from 'node:zlib';

const APP = (process.env.SUSSBURY_URL ?? 'https://sussbury.vercel.app').replace(/\/$/, '');
const SUPABASE = (process.env.SUPABASE_URL ?? 'https://hiyaggqmnshuaypafucu.supabase.co').replace(/\/$/, '');
const SERVICE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();
let anonKey = (process.env.SUPABASE_ANON_KEY ?? '').trim();

const GREEN = '#0E7A52';
const SHELL_VERSION = 'sussbury-shell-v2';
const rows = [];

function record(name, ok, expected, actual) {
  rows.push({ name, ok, expected, actual });
}

function skip(name, why) {
  rows.push({ name, ok: null, expected: 'run', actual: `SKIP ${why}` });
}

async function get(url, init) {
  const response = await fetch(url, { ...init, redirect: 'follow' });
  const body = await response.text();
  return { status: response.status, headers: response.headers, body };
}

// ---------------------------------------------------------------------------
// The checks that need nothing but the public site
// ---------------------------------------------------------------------------

async function checkShellVersion() {
  const { status, body } = await get(`${APP}/sw.js`);
  const found = (body.match(/sussbury-shell-v\d+/) ?? ['(none)'])[0];
  record('service worker version', status === 200 && found === SHELL_VERSION, SHELL_VERSION, `${found} (HTTP ${status})`);
}

async function checkHtmlCacheControl() {
  const { status, headers } = await get(`${APP}/`);
  const value = headers.get('cache-control') ?? '(none)';
  record('cache-control on /', status === 200 && /\bno-cache\b/.test(value), 'no-cache, must-revalidate', value);
}

async function checkSosIsClosed() {
  // The route is POST. A GET answers 404 for a different reason (no such
  // method), which would look like a pass without testing the guard.
  const { status, body } = await get(`${APP}/api/v1/sos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  record('POST /api/v1/sos without a token', status === 401, '401', `${status} ${body.slice(0, 60)}`);
}

async function checkOwnerDashboardIsClosed() {
  const { status, body } = await get(`${APP}/api/v1/owner/dashboard`);
  record('GET /api/v1/owner/dashboard without a token', status === 401, '401', `${status} ${body.slice(0, 60)}`);
}

async function checkBundle() {
  const { body: html } = await get(`${APP}/`);
  const bundle = (html.match(/\/assets\/index-[A-Za-z0-9_-]+\.js/) ?? [null])[0];
  const css = (html.match(/\/assets\/index-[A-Za-z0-9_-]+\.css/) ?? [null])[0];
  record('client bundle', Boolean(bundle), 'an /assets/index-*.js', bundle ?? '(none)');

  if (!css) {
    record(`CSS carries ${GREEN}`, false, GREEN, 'no stylesheet in index.html');
    return;
  }
  const { body: stylesheet } = await get(`${APP}${css}`);
  const lower = stylesheet.toLowerCase();
  const rgb = '14, 122, 82';
  const has = lower.includes(GREEN.toLowerCase()) || lower.replace(/\s+/g, ' ').includes(rgb);
  record(`CSS carries ${GREEN}`, has, GREEN, has ? 'present' : 'absent');
}

/** The mean colour of the opaque pixels of an RGBA/RGB PNG. */
function pngColours(buffer) {
  const signature = buffer.subarray(0, 8).toString('latin1');
  if (signature !== '\x89PNG\r\n\x1a\n') throw new Error('not a PNG');
  let offset = 8;
  let width = 0;
  let height = 0;
  let colorType = 0;
  let bitDepth = 0;
  let interlace = 0;
  const idat = [];
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.subarray(offset + 4, offset + 8).toString('latin1');
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') {
      break;
    }
    offset += 12 + length;
  }
  if (bitDepth !== 8 || interlace !== 0 || (colorType !== 6 && colorType !== 2)) {
    throw new Error(`unsupported PNG (bitDepth ${bitDepth}, colorType ${colorType}, interlace ${interlace})`);
  }
  const channels = colorType === 6 ? 4 : 3;
  const stride = width * channels;
  const raw = inflateSync(Buffer.concat(idat));
  const pixels = Buffer.alloc(stride * height);
  let previous = Buffer.alloc(stride);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const out = Buffer.alloc(stride);
    for (let x = 0; x < stride; x += 1) {
      const a = x >= channels ? out[x - channels] : 0;
      const b = previous[x];
      const c = x >= channels ? previous[x - channels] : 0;
      let value = line[x];
      if (filter === 1) value += a;
      else if (filter === 2) value += b;
      else if (filter === 3) value += Math.floor((a + b) / 2);
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        value += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      out[x] = value & 0xff;
    }
    out.copy(pixels, y * stride);
    previous = out;
  }
  let n = 0;
  let r = 0;
  let g = 0;
  let bl = 0;
  let green = 0;
  for (let i = 0; i < pixels.length; i += channels) {
    const alpha = channels === 4 ? pixels[i + 3] : 255;
    if (alpha <= 32) continue;
    const pr = pixels[i];
    const pg = pixels[i + 1];
    const pb = pixels[i + 2];
    n += 1;
    r += pr;
    g += pg;
    bl += pb;
    if (pg > pr + 15 && pg > pb + 15) green += 1;
  }
  return { n, r: r / n, g: g / n, b: bl / n, greenShare: green / n };
}

async function checkMarkIsGreen() {
  const response = await fetch(`${APP}/brand/v2/mark-light.png`);
  if (!response.ok) {
    record('mark-light.png is green', false, 'a green mark', `HTTP ${response.status}`);
    return;
  }
  try {
    const { n, r, g, b, greenShare } = pngColours(Buffer.from(await response.arrayBuffer()));
    const mean = `mean rgb ${r.toFixed(0)} ${g.toFixed(0)} ${b.toFixed(0)}`;
    record('mark-light.png is green', n > 0 && greenShare >= 0.95 && g > r && g > b, '>=95% green-dominant', `${(greenShare * 100).toFixed(1)}% green, ${mean}`);
  } catch (error) {
    record('mark-light.png is green', false, 'a readable PNG', String(error?.message ?? error));
  }
}

// ---------------------------------------------------------------------------
// The checks that need an account
// ---------------------------------------------------------------------------

async function serviceFetch(path, init = {}) {
  return fetch(`${SUPABASE}${path}`, {
    ...init,
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
}

async function makeAccount(email, role, password) {
  const response = await serviceFetch('/auth/v1/admin/users', {
    method: 'POST',
    body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { role } }),
  });
  const body = await response.json().catch(() => ({}));
  return body?.id ?? null;
}

async function signIn(email, password) {
  const response = await fetch(`${SUPABASE}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: anonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const body = await response.json().catch(() => ({}));
  return body?.access_token ?? null;
}

async function rpc(name, token, args) {
  const response = await fetch(`${SUPABASE}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: anonKey, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  const text = await response.text();
  let parsed = null;
  try { parsed = JSON.parse(text); } catch { /* a plain error body */ }
  return { status: response.status, body: parsed, text };
}

async function deleteAccount(id) {
  for (const table of ['family_alerts', 'family_invites', 'scan_history', 'notifications', 'audit_logs', 'push_subscriptions', 'signin_attempts']) {
    const filter = table === 'family_alerts'
      ? `or=(senior_id.eq.${id},guardian_id.eq.${id})`
      : table === 'family_invites'
        ? `or=(guardian_id.eq.${id},accepted_by.eq.${id})`
        : `user_id=eq.${id}`;
    await serviceFetch(`/rest/v1/${table}?${filter}`, { method: 'DELETE' }).catch(() => null);
  }
  await serviceFetch(`/auth/v1/admin/users/${id}`, { method: 'DELETE' }).catch(() => null);
}

async function checkOwnerDashboardWithAccount(account) {
  const response = await get(`${APP}/api/v1/owner/dashboard`, {
    headers: { Authorization: `Bearer ${account.token}` },
  });
  record('GET /api/v1/owner/dashboard as a normal account', response.status === 403, '403', `${response.status} ${response.body.slice(0, 60)}`);
}

async function checkFamilyPath(guardian, senior) {
  const invite = await rpc('create_family_invite', guardian.token, { p_email: senior.email });
  const code = (Array.isArray(invite.body) ? invite.body[0] : invite.body)?.code ?? '';
  record('family invite created', invite.status === 200 && Boolean(code), '200 + a code', `${invite.status} ${code || invite.text.slice(0, 60)}`);

  const accept = await rpc('accept_family_invite', senior.token, { p_token: code });
  record('senior accepts the invite', accept.status === 200, '200', `${accept.status} ${accept.text.slice(0, 80)}`);

  const scan = await rpc('create_my_scan', senior.token, {
    p_content_type: 'url',
    p_content_preview: 'deploy-check.example',
    p_language_detected: 'ar',
  });
  record('senior can record a check', scan.status === 200, '200', `${scan.status}`);

  const sos = await rpc('raise_sos', senior.token, {});
  record('senior can raise SOS', sos.status === 200 && Boolean(sos.body?.ok), '200 + ok', `${sos.status} ${sos.text.slice(0, 60)}`);

  const alerts = await fetch(`${SUPABASE}/rest/v1/family_alerts?select=alert_type&limit=5`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${guardian.token}` },
  }).then((r) => r.json()).catch(() => []);
  const sawAlert = Array.isArray(alerts) && alerts.some((row) => row.alert_type === 'sos_manual');
  record('guardian sees the SOS alert', sawAlert, 'sos_manual in family_alerts', sawAlert ? 'seen' : JSON.stringify(alerts).slice(0, 80));

  const scans = await fetch(`${SUPABASE}/rest/v1/scan_history?select=id&limit=5`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${guardian.token}` },
  }).then((r) => r.json()).catch(() => []);
  const sawScan = Array.isArray(scans) && scans.length > 0;
  record('guardian sees the senior check', sawScan, 'one row', sawScan ? `${scans.length} row(s)` : JSON.stringify(scans).slice(0, 80));
}

async function readAnonKeyFromBundle() {
  if (anonKey) return;
  const { body: html } = await get(`${APP}/`);
  const bundle = (html.match(/\/assets\/index-[A-Za-z0-9_-]+\.js/) ?? [null])[0];
  if (!bundle) return;
  const { body: script } = await get(`${APP}${bundle}`);
  anonKey = (script.match(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/) ?? [''])[0];
}

// ---------------------------------------------------------------------------

const stamp = Date.now();
const password = `Aud${stamp}Xy9!aB`;
let guardianId = null;
let seniorId = null;

try {
  await checkShellVersion();
  await checkHtmlCacheControl();
  await checkSosIsClosed();
  await checkOwnerDashboardIsClosed();
  await checkBundle();
  await checkMarkIsGreen();

  if (!SERVICE_KEY) {
    skip('owner dashboard as a normal account', 'SUPABASE_SERVICE_ROLE_KEY not set');
    for (const name of ['family invite created', 'senior accepts the invite', 'senior can record a check', 'senior can raise SOS', 'guardian sees the SOS alert', 'guardian sees the senior check']) {
      skip(name, 'SUPABASE_SERVICE_ROLE_KEY not set');
    }
  } else {
    await readAnonKeyFromBundle();
    if (!anonKey) {
      record('anon key', false, 'readable from the bundle', 'not found');
    } else {
      const guardianEmail = `deploy-check-g-${stamp}@sussbury.test`;
      const seniorEmail = `deploy-check-s-${stamp}@sussbury.test`;
      guardianId = await makeAccount(guardianEmail, 'guardian', password);
      seniorId = await makeAccount(seniorEmail, 'senior', password);
      const guardianToken = guardianId ? await signIn(guardianEmail, password) : null;
      const seniorToken = seniorId ? await signIn(seniorEmail, password) : null;
      if (!guardianToken || !seniorToken) {
        record('test accounts', false, 'two signed-in accounts', `guardian=${Boolean(guardianToken)} senior=${Boolean(seniorToken)}`);
      } else {
        record('test accounts', true, 'two signed-in accounts', 'ok');
        await checkOwnerDashboardWithAccount({ token: guardianToken });
        await checkFamilyPath(
          { token: guardianToken, email: guardianEmail },
          { token: seniorToken, email: seniorEmail },
        );
      }
    }
  }
} finally {
  if (guardianId) await deleteAccount(guardianId);
  if (seniorId) await deleteAccount(seniorId);
}

const width = Math.max(...rows.map((row) => row.name.length));
console.log('');
console.log(`${'check'.padEnd(width)}  result  expected / actual`);
console.log(`${'-'.repeat(width)}  ------  ----------------`);
for (const row of rows) {
  const mark = row.ok === null ? 'SKIP  ' : row.ok ? 'PASS  ' : 'FAIL  ';
  console.log(`${row.name.padEnd(width)}  ${mark}  ${row.expected} / ${row.actual}`);
}
const failed = rows.filter((row) => row.ok === false).length;
const skipped = rows.filter((row) => row.ok === null).length;
console.log('');
console.log(`${rows.length - failed - skipped} passed, ${failed} failed, ${skipped} skipped`);
if (guardianId || seniorId) console.log('the two test accounts were deleted again');
process.exit(failed > 0 ? 1 : 0);
