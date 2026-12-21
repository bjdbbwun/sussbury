/**
 * Sussbury watch — keeps the threat table fresh without anyone opening the app.
 *
 * Runs on a Cron Trigger only: there is no fetch handler and no route, so the
 * Worker has no public surface. Every secret comes from Worker secrets.
 *
 * Each cycle:
 *   1. destroylist Primary delta (hotlist.json, primary.added only — the
 *      Community files are never read, per
 *      supabase_migration_feed_licences_enforced.sql) -> new domains into
 *      public.threat_entries, tagged with the Moroccan brand they impersonate.
 *   2. Certificate Transparency sweep every fifth cycle: one brand's alias
 *      queried against crt.sh, names filtered to lookalike hosts, inserted with
 *      the same brand tag. Only names are read; no host is ever fetched.
 *   3. one row per step in public.threat_feed_runs with fetched/written, so
 *      every cycle's new-domain count is on the record.
 *
 * Brand matching is a port of moroccanBrandInHost() in moroccan-brands.ts, and
 * reads brand_registry so the two lists cannot drift apart silently.
 */

const DESTROYLIST_URLS = [
  'https://raw.githubusercontent.com/phishdestroy/destroylist/dist/hotlist.json',
  'https://cdn.jsdelivr.net/gh/phishdestroy/destroylist@dist/hotlist.json',
];
const CRT_URL = 'https://crt.sh/';
const SRC_DESTROYLIST = 'destroylist';
const SRC_CT = 'ct_brand';
const LICENSED = ['allowed', 'conditional'];
const INSERT_BATCH = 400;
const CYCLE_MINUTES = 5;
const CT_EVERY = 5;
const CT_TIMEOUT_MS = 25000;

/**
 * Words a lookalike puts next to a brand. A short alias like "cih" is only
 * taken as impersonation when one of these sits in the same host, which is what
 * keeps cih.jp (CIH Corporation, Japan) out of the table.
 */
const IMPERSONATION_WORDS = new Set([
  'bank', 'banque', 'banking', 'ebanking', 'pay', 'paiement', 'payment', 'cash', 'transfer',
  'virement', 'secure', 'securise', 'security', 'login', 'signin', 'connexion', 'connection',
  'connect', 'compte', 'account', 'verify', 'verification', 'verifie', 'auth', 'oauth',
  'client', 'espace', 'service', 'services', 'support', 'aide', 'help', 'center', 'centre',
  'online', 'app', 'mobile', 'maroc', 'morocco', 'officiel', 'official', 'info', 'alerte',
  'alert', 'update', 'mise', 'ajour', 'remboursement', 'refund', 'bonus', 'offre', 'promo',
  'sondage', 'enquete', 'survey', 'gift', 'cadeau', 'wallet', 'carte', 'card', 'rib', 'otp',
]);

export default {
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(runCycle(env, { trigger: `cron:${controller.cron || ''}` }));
  },
};

export async function runCycle(env, opts = {}) {
  const now = opts.now ? new Date(opts.now) : new Date();
  const dryRun = Boolean(opts.dryRun);
  const out = { started_at: now.toISOString(), dry_run: dryRun, steps: [] };
  let brands = [];
  try {
    brands = await loadBrands(env);
  } catch (err) {
    out.steps.push({ source: 'brand_registry', ok: false, error: String((err && err.message) || err) });
    return out;
  }
  const sources = await loadSources(env);
  out.steps.push(await destroylistStep(env, { now, dryRun, brands, sources }));
  out.steps.push(await ctStep(env, { now, dryRun, brands, sources }));
  out.steps.push(await brandBackfillStep(env, { now, dryRun, brands }));
  out.total_written = out.steps.reduce((n, s) => n + (s.written || 0), 0);
  return out;
}

/* ------------------------------------------------------------------ supabase */

function sbEnv(env) {
  const url = String(env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = String(env.SUPABASE_SERVICE_ROLE_KEY || '');
  if (!url || !key) throw new Error('missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY secret');
  return { url, key };
}

function sbHeaders(env, extra = {}) {
  const { key } = sbEnv(env);
  return { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...extra };
}

async function sbGet(env, path) {
  const { url } = sbEnv(env);
  const res = await fetch(`${url}/rest/v1/${path}`, { headers: sbHeaders(env) });
  if (!res.ok) throw new Error(`supabase GET ${path} -> ${res.status} ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

/** Insert rows, ignore the ones already listed. Returns the rows actually added. */
async function sbInsertNew(env, rows) {
  const { url } = sbEnv(env);
  const added = [];
  for (let i = 0; i < rows.length; i += INSERT_BATCH) {
    const batch = rows.slice(i, i + INSERT_BATCH);
    const res = await fetch(`${url}/rest/v1/threat_entries?on_conflict=source,kind,entry`, {
      method: 'POST',
      headers: sbHeaders(env, { Prefer: 'resolution=ignore-duplicates,return=representation' }),
      body: JSON.stringify(batch),
    });
    if (!res.ok) throw new Error(`supabase insert -> ${res.status} ${(await res.text()).slice(0, 300)}`);
    const written = await res.json();
    if (Array.isArray(written)) added.push(...written);
  }
  return added;
}

async function sbLogRun(env, run) {
  if (run.dryRun) return;
  const { url } = sbEnv(env);
  const body = {
    source: run.source,
    started_at: run.started_at,
    finished_at: new Date().toISOString(),
    ok: Boolean(run.ok),
    fetched: Number(run.fetched || 0),
    written: Number(run.written || 0),
    error: run.error ? String(run.error).slice(0, 500) : null,
    served_from: run.served_from || null,
  };
  const res = await fetch(`${url}/rest/v1/threat_feed_runs`, {
    method: 'POST',
    headers: sbHeaders(env, { Prefer: 'return=minimal' }),
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`supabase run log -> ${res.status} ${(await res.text()).slice(0, 200)}`);
}

async function loadBrands(env) {
  const rows = await sbGet(env, 'brand_registry?select=brand_id,aliases,official_domains&order=brand_id');
  return rows.map((r) => ({
    id: r.brand_id,
    aliases: (r.aliases || []).map((a) => String(a).toLowerCase()).filter(Boolean),
    official: (r.official_domains || []).map((d) => String(d).toLowerCase()),
  }));
}

async function loadSources(env) {
  try {
    const rows = await sbGet(env, 'threat_sources?select=name,enabled,commercial_use');
    const map = {};
    for (const r of rows) map[r.name] = r;
    return map;
  } catch {
    return {};
  }
}

function sourceReadable(sources, name, { requireRow = false } = {}) {
  const row = sources[name];
  // destroylist is registered by the app's own migrations; an unknown row there
  // is not a reason to stop. A discovery source only ever runs from an
  // explicit, licensed row: no row, no reads.
  if (!row) return !requireRow;
  return row.enabled === true && LICENSED.includes(String(row.commercial_use || '').toLowerCase());
}

/* ---------------------------------------------------------------- brand match */

function tokensOf(value) {
  return String(value || '')
    .toLowerCase()
    .split(/[^a-z0-9à-ÿ]+/i)
    .filter(Boolean);
}

function isOfficialDomain(host, official) {
  const h = String(host || '').toLowerCase().replace(/\.$/, '');
  return official.some((d) => h === d || h.endsWith(`.${d}`));
}

function aliasInTokens(aliasTokens, hostTokens) {
  if (!aliasTokens.length) return false;
  for (let i = 0; i + aliasTokens.length <= hostTokens.length; i += 1) {
    let hit = true;
    for (let j = 0; j < aliasTokens.length; j += 1) {
      if (hostTokens[i + j] !== aliasTokens[j]) {
        hit = false;
        break;
      }
    }
    if (hit) return true;
  }
  return false;
}

/** The Moroccan brand a host name impersonates, or null. Port of moroccanBrandInHost(). */
export function matchBrand(host, brands) {
  const hostTokens = tokensOf(String(host || '').replace(/\.$/, ''));
  if (!hostTokens.length) return null;
  for (const brand of brands) {
    if (isOfficialDomain(host, brand.official)) continue;
    for (const alias of brand.aliases) {
      if (aliasInTokens(tokensOf(alias), hostTokens)) return brand.id;
    }
  }
  return null;
}

/**
 * The brand tag written on a row: the alias match plus the precision rule in
 * looksLikeImpersonation, so cih.jp (CIH Corporation, Japan) is not tagged as
 * CIH Bank just because the token matches.
 */
export function brandFor(host, brands) {
  for (const brand of brands) {
    if (isOfficialDomain(host, brand.official)) return null;
    for (const alias of brand.aliases) {
      if (looksLikeImpersonation(host, brand, tokensOf(alias))) return brand.id;
    }
  }
  return null;
}

const SECOND_LEVEL = new Set(['com', 'co', 'org', 'net', 'gov', 'ac', 'edu', 'gob', 'mil']);

/**
 * The registrable domain a host sits under, without a public suffix list: the
 * label before the TLD, or before a two-part suffix such as com.eg or co.ma.
 */
export function registrable(host) {
  const labels = String(host || '').toLowerCase().replace(/\.$/, '').split('.').filter(Boolean);
  if (labels.length < 2) return { sld: '', base: '' };
  const tldLabels = labels.length >= 3 && SECOND_LEVEL.has(labels[labels.length - 2]) ? 2 : 1;
  const index = labels.length - 1 - tldLabels;
  return { sld: labels[index] || '', base: labels.slice(index).join('.') };
}

/**
 * Whether a certificate name is worth storing as a lookalike.
 *
 * The brand has to be in the registrable domain itself, together with a word a
 * lure page would use, and the registrable domain must not be the brand's own.
 * A brand token anywhere in a host is not enough: attijariwafa's own
 * attijariwafa.com.eg, attijariwafa.net and attijariwafabank-europe.de all
 * appear in Certificate Transparency, and a rule that took the token alone
 * would list the bank's own sites as phishing.
 */
export function looksLikeImpersonation(host, brand, aliasTokens) {
  const h = String(host || '').toLowerCase().replace(/\.$/, '');
  if (!h || h.length > 250 || /[^a-z0-9.\-à-ÿ]/.test(h) || !h.includes('.')) return false;
  if (isOfficialDomain(h, brand.official)) return false;
  const { sld, base } = registrable(h);
  if (!base || isOfficialDomain(base, brand.official)) return false;
  const sldTokens = tokensOf(sld);
  if (!aliasInTokens(aliasTokens, sldTokens)) return false;
  return sldTokens.some((t) => IMPERSONATION_WORDS.has(t));
}

/* ------------------------------------------------------------------ step one */

export function parseHotlist(body) {
  const data = typeof body === 'string' ? JSON.parse(body) : body;
  const added = (data && data.primary && data.primary.added) || [];
  const seen = new Set();
  const out = [];
  for (const raw of added) {
    const host = String(raw || '').trim().toLowerCase().replace(/^\*?\./, '').replace(/\.$/, '');
    if (!host || /\s/.test(host) || !host.includes('.') || host.length > 250) continue;
    if (seen.has(host)) continue;
    seen.add(host);
    out.push(host);
  }
  return out;
}

async function destroylistStep(env, { now, dryRun, brands, sources }) {
  const step = { source: SRC_DESTROYLIST, started_at: now.toISOString(), fetched: 0, written: 0, ok: false };
  if (!sourceReadable(sources, SRC_DESTROYLIST)) {
    step.error = 'source disabled or not licensed in threat_sources';
    return step;
  }
  try {
    let body = null;
    for (const url of DESTROYLIST_URLS) {
      try {
        const res = await fetch(url, { headers: { 'User-Agent': 'sussbury-watch/1.0' } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        body = await res.text();
        step.served_from = url;
        break;
      } catch (err) {
        step.error = String((err && err.message) || err);
      }
    }
    if (body === null) throw new Error(step.error || 'hotlist unreachable');
    const hosts = parseHotlist(body);
    step.fetched = hosts.length;
    const rows = hosts.map((host) => ({
      source: SRC_DESTROYLIST,
      kind: 'domains',
      entry: host,
      host,
      brand: brandFor(host, brands),
    }));
    if (dryRun) {
      step.written = rows.length;
      step.branded = rows.filter((r) => r.brand).length;
    } else {
      const added = await sbInsertNew(env, rows);
      step.written = added.length;
      step.branded = added.filter((r) => r && r.brand).length;
    }
    step.ok = true;
    step.error = null;
  } catch (err) {
    step.error = String((err && err.message) || err);
  }
  await safeLog(env, step, dryRun);
  return step;
}

/* ------------------------------------------------------------------ step two */

/** Host names carried by a crt.sh JSON answer, without building 2000 objects. */
export function parseCrtNames(body) {
  const names = new Set();
  const pattern = /"name_value":"((?:[^"\\]|\\.)*)"/g;
  let match;
  while ((match = pattern.exec(body)) !== null) {
    for (const raw of match[1].split('\\n')) {
      const host = raw.trim().toLowerCase().replace(/^\*\.?/, '').replace(/\.$/, '');
      if (!host || host.length > 250 || !host.includes('.') || /[^a-z0-9.\-à-ÿ]/.test(host)) continue;
      names.add(host);
    }
  }
  return [...names];
}

async function ctStep(env, { now, dryRun, brands, sources }) {
  const step = { source: SRC_CT, started_at: now.toISOString(), fetched: 0, written: 0, ok: false };
  if (!sourceReadable(sources, SRC_CT, { requireRow: true })) {
    step.skipped = 'no licensed threat_sources row: source is off';
    return step;
  }
  const slot = Math.floor(now.getTime() / (CYCLE_MINUTES * 60 * 1000));
  if (slot % CT_EVERY !== 0) {
    step.skipped = `next sweep in ${CT_EVERY - (slot % CT_EVERY)} cycles`;
    return step;
  }
  if (!brands.length) {
    step.error = 'brand_registry is empty';
    return step;
  }
  const brand = brands[Math.floor(slot / CT_EVERY) % brands.length];
  // One word, the longest: a phrase query against crt.sh matches any
  // certificate whose identity carries those words, which is noise.
  const aliases = brand.aliases.map((a) => ({ text: a, tokens: tokensOf(a) })).filter((a) => a.tokens.length);
  const single = aliases.filter((a) => a.tokens.length === 1).sort((a, b) => b.tokens[0].length - a.tokens[0].length);
  const alias = single[0] || aliases.sort((a, b) => b.tokens.join('').length - a.tokens.join('').length)[0];
  if (!alias) {
    step.error = `brand ${brand.id} has no alias to query`;
    return step;
  }
  step.brand = brand.id;
  step.query = alias.text;
  try {
    const url = `${CRT_URL}?q=${encodeURIComponent(alias.text)}&output=json`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'sussbury-watch/1.0' },
      signal: AbortSignal.timeout(CT_TIMEOUT_MS),
    });
    step.served_from = url;
    if (!res.ok) throw new Error(`crt.sh HTTP ${res.status}`);
    const body = await res.text();
    const hosts = parseCrtNames(body);
    step.fetched = hosts.length;
    const rows = [];
    for (const host of hosts) {
      if (!looksLikeImpersonation(host, brand, alias.tokens)) continue;
      rows.push({ source: SRC_CT, kind: 'domains', entry: host, host, brand: brand.id });
    }
    step.candidates = rows.length;
    if (dryRun) {
      step.written = rows.length;
      step.sample = rows.slice(0, 10).map((r) => r.host);
    } else if (rows.length) {
      const added = await sbInsertNew(env, rows);
      step.written = added.length;
      step.sample = added.slice(0, 5).map((r) => r.host);
    }
    step.ok = true;
  } catch (err) {
    step.error = String((err && err.message) || err);
  }
  await safeLog(env, step, dryRun);
  return step;
}

/* ---------------------------------------------------------------- step three */

/**
 * Rows already in the table that were written before the brand column existed.
 * A few hundred a cycle, newest first, tagged in place: no new row, no new
 * source, just the brand the host impersonates. Not logged in threat_feed_runs
 * — it fetches no feed and adds no domain.
 */
async function brandBackfillStep(env, { now, dryRun, brands }) {
  const step = { source: 'brand_backfill', started_at: now.toISOString(), fetched: 0, written: 0, ok: false };
  try {
    const rows = await sbGet(env, 'threat_entries?select=id,host&brand=is.null&order=first_seen.desc&limit=500');
    step.fetched = rows.length;
    const byBrand = new Map();
    for (const row of rows) {
      const brand = brandFor(row.host, brands);
      if (!brand) continue;
      if (!byBrand.has(brand)) byBrand.set(brand, []);
      byBrand.get(brand).push(row.id);
    }
    step.written = [...byBrand.values()].reduce((n, ids) => n + ids.length, 0);
    if (dryRun) return step;
    const { url } = sbEnv(env);
    for (const [brand, ids] of byBrand) {
      const res = await fetch(`${url}/rest/v1/threat_entries?id=in.(${ids.join(',')})`, {
        method: 'PATCH',
        headers: sbHeaders(env, { Prefer: 'return=minimal' }),
        body: JSON.stringify({ brand }),
      });
      if (!res.ok) throw new Error(`supabase brand patch -> ${res.status} ${(await res.text()).slice(0, 200)}`);
    }
    step.ok = true;
  } catch (err) {
    step.error = String((err && err.message) || err);
  }
  return step;
}

async function safeLog(env, step, dryRun) {
  try {
    await sbLogRun(env, { ...step, dryRun });
  } catch (err) {
    step.log_error = String((err && err.message) || err);
  }
}
