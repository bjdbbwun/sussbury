import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
  buildCandidate,
  classify,
  dedupeKey,
  parseAmmc,
  parseHtmlPage,
  parseRss,
  parseTelegram,
  relevance,
  scrub,
  titleKey,
} from '../scripts/radar/extract.mjs';
import { insertCandidates, insertRun } from '../scripts/radar/collect.mjs';

// The radar's collector is the one part of Sussbury that writes to the database
// without anyone watching, so these tests hold the things that would make it
// wrong quietly: a parser that reads the wrong field, a keyword test that
// matches inside another word, a write that reports success for a rejection.

// The collector's write functions take the real fetch; the tests hand them a
// stand-in that records the request and answers with a shape, so the cast is
// the seam between the two.
const asFetch = (impl: (url: string, init: RequestInit) => Promise<unknown>) =>
  impl as unknown as typeof fetch;

const NEWS = {
  id: 'test_news',
  name: 'Test News',
  kind: 'news',
  type: 'rss',
  url: 'https://example.ma/feed',
  moroccan: true,
};

test('rss: reads title, link, date and body, and strips the markup', () => {
  const xml = `<?xml version="1.0"?><rss><channel>
    <item>
      <title><![CDATA[تحذير من رسالة تطلب رمز البنك]]></title>
      <link>https://example.ma/a</link>
      <pubDate>Tue, 22 Dec 2026 10:00:00 +0000</pubDate>
      <description><![CDATA[<p>رسالة <b>مزيفة</b> تطلب رمز التحقق.</p>]]></description>
    </item>
    <item><title>بلا رابط</title></item>
  </channel></rss>`;
  const items = parseRss(xml, NEWS);
  assert.equal(items.length, 1, 'an item with no link is not an item');
  assert.equal(items[0].title, 'تحذير من رسالة تطلب رمز البنك');
  assert.equal(items[0].url, 'https://example.ma/a');
  assert.equal(items[0].published_at, '2026-12-22T10:00:00.000Z');
  assert.match(items[0].text, /رسالة مزيفة تطلب/);
  assert.doesNotMatch(items[0].text, /<b>/, 'markup does not survive');
});

test('rss: a relative link becomes absolute and a trailing site name is dropped', () => {
  const xml = `<rss><channel><item>
    <title>Escroquerie au faux conseiller bancaire | Test News</title>
    <link>/article/1</link>
  </item></channel></rss>`;
  const [item] = parseRss(xml, NEWS);
  assert.equal(item.url, 'https://example.ma/article/1');
  assert.equal(item.title, 'Escroquerie au faux conseiller bancaire');
});

test('ammc: takes the date and the link that follow each other', () => {
  const html = `<div><time datetime="2026-11-19T10:00:00Z">19/11/2026</time>
    <a href="/fr/actualites/lammc-met-en-garde-le-public">L’AMMC met en garde le public contre les groupes Whatsapp</a></div>`;
  const [item] = parseAmmc(html, { ...NEWS, id: 'ammc', name: 'AMMC', kind: 'regulator' });
  assert.equal(item.title, 'L’AMMC met en garde le public contre les groupes Whatsapp');
  assert.equal(item.url, 'https://example.ma/fr/actualites/lammc-met-en-garde-le-public');
  assert.equal(item.published_at, '2026-11-19T10:00:00.000Z');
});

test('ammc: the mega-menu repetition does not become a second item', () => {
  const block = `<time datetime="2026-12-22T17:47:53Z">22/12/2026</time>
    <a href="/fr/actualites/a">Communiqué de presse relatif à la réunion du comité</a>`;
  const items = parseAmmc(`<div>${block}</div><div>${block}</div>`, NEWS);
  assert.equal(items.length, 2, 'the parser returns both; the caller dedupes by url');
  assert.equal(items[0].url, items[1].url);
});

test('telegram: keeps the post link and the date, and scrubs contact details', () => {
  const html = `<div class="tgme_widget_message text_not_supported" data-post="nsaben7/123">
      <div class="tgme_widget_message_text js-message_text">نصاب جديد كيف ينصب على الناس عبر الاستثمار، رقمه 0612345678 وحسابه @hajer_tark</div>
      <time datetime="2026-10-22T09:33:10+00:00"></time>
    </div>`;
  const [item] = parseTelegram(html, { ...NEWS, id: 'tg', name: 'Telegram', kind: 'telegram', type: 'telegram' });
  assert.equal(item.url, 'https://t.me/nsaben7/123');
  assert.equal(item.published_at, '2026-10-22T09:33:10.000Z');
  const candidate = buildCandidate(item);
  assert.doesNotMatch(candidate.title, /0612345678/);
  assert.doesNotMatch(candidate.summary, /hajer_tark/);
  assert.match(candidate.summary, /\[رقم\]/);
});

test('bank page: paragraphs are the item, the navigation is not', () => {
  const html = `<html><body><nav><p>Ouvrir un compte</p></nav>
    <h1>Sensibilisation fraude</h1>
    <p>Des pirates exploitent WhatsApp en envoyant un SMS frauduleux semblant provenir de l’application, puis demandent le code reçu.</p>
    </body></html>`;
  const [item] = parseHtmlPage(html, { ...NEWS, kind: 'bank', type: 'html_page' });
  assert.equal(item.title, 'Sensibilisation fraude');
  assert.match(item.text, /Des pirates exploitent WhatsApp/);
});

test('arabic: a keyword does not match inside another word', () => {
  // "منصب" (a post, an office) contains "نصب" as letters. Substring matching
  // turned every appointment story in the country into a scam candidate.
  const appointment = {
    title: 'كوميدي سابق في منصب نائب الرئيس',
    text: 'أقر البرلمان تعيين السيناتور في منصب نائب الرئيس بعد ستة أشهر.',
    url: 'https://example.ma/b',
    published_at: null,
    source: NEWS,
  };
  assert.equal(relevance(appointment).ok, false);
  assert.equal(relevance(appointment).why, 'no scam signal');

  // With the article attached (النصب) the same root is the word we want.
  const real = {
    ...appointment,
    title: 'النصب عبر رسائل واتساب يتجدد',
    text: 'حالات النصب والاحتيال عبر رسائل تطلب رمز التحقق من البنك.',
  };
  assert.equal(relevance(real).ok, true);
});

test('relevance: a weak word needs the headline to carry the context', () => {
  const weather = {
    title: 'Vagues dangereuses de 4 à 7 mètres sur les côtes',
    text: 'La météorologie met en garde contre une forte houle. Le lien avec la baignade est déconseillé.',
    url: 'https://example.ma/c',
    published_at: null,
    source: NEWS,
  };
  assert.equal(relevance(weather).ok, false);
  assert.equal(relevance(weather).why, 'weak signal only');

  const scam = {
    title: 'تحذير من رسالة تطلب رمز البنك',
    text: 'تحذر السلطات من رسالة تطلب رمز التحقق.',
    url: 'https://example.ma/d',
    published_at: null,
    source: NEWS,
  };
  assert.equal(relevance(scam).ok, true);
});

test('relevance: a court report with no technique in it is not a radar entry', () => {
  const report = {
    title: 'محكمة الدار البيضاء تؤجل محاكمة متهمين في ملف النصب',
    text: 'قررت المحكمة تأجيل النظر في ملف النصب والاحتيال إلى جلسة لاحقة، بعد استماعها إلى المحامين.',
    url: 'https://example.ma/e',
    published_at: null,
    source: NEWS,
  };
  assert.equal(relevance(report).ok, false);
  assert.equal(relevance(report).why, 'court report, no technique');
});

test('relevance: a non-Moroccan source has to name Morocco', () => {
  const global = { ...NEWS, moroccan: false };
  const elsewhere = {
    title: 'Police warn of new phishing wave in Spain',
    text: 'Officers said the phishing messages ask for card details.',
    url: 'https://example.com/a',
    published_at: null,
    source: global,
  };
  assert.equal(relevance(elsewhere).ok, false);
  assert.equal(relevance(elsewhere).why, 'not about Morocco');

  const here = {
    ...elsewhere,
    title: 'Phishing wave reaches Moroccan bank customers',
    text: 'Moroccan customers reported phishing messages asking for card details.',
  };
  assert.equal(relevance(here).ok, true);
});

test('relevance: old items are dropped, undated listing entries are kept', () => {
  const old = {
    title: 'تحذير من النصب عبر رسائل واتساب',
    text: 'رسالة تطلب رمز التحقق.',
    url: 'https://example.ma/f',
    published_at: '2025-01-01T00:00:00.000Z',
    source: NEWS,
  };
  assert.equal(relevance(old, new Date('2026-12-23T00:00:00Z')).ok, false);

  const undated = { ...old, published_at: null };
  assert.equal(relevance(undated).ok, true);
});

test('classify: the type follows the technique, not the channel', () => {
  assert.equal(
    classify('اتصل بك شخص يقول إنه من البنك ويطلب رمز التحقق لبطاقتك البنكية').type,
    'bank_impersonation',
  );
  assert.equal(
    classify('رسالة من صديق على واتساب تطلب رمز التحقق الذي وصلك لاختراق حسابه').type,
    'whatsapp_takeover',
  );
  // WhatsApp on its own is a channel, not a takeover.
  assert.notEqual(classify('أرسلوا لي عرضًا عبر واتساب').type, 'whatsapp_takeover');
  assert.equal(classify('شركة تعمل بالتسويق الهرمي وتطلب ضم أعضاء جدد').type, 'pyramid_scheme');
  assert.equal(
    classify('L’AMMC met en garde contre une plateforme d’investissement non autorisée').type,
    'investment_fraud',
  );
});

test('dedupe: the same headline in two spellings is one key', () => {
  const plain = dedupeKey('تحذير من رسالة تطلب رمز البنك', 'bank_impersonation');
  const decorated = dedupeKey('تَحْذِيرٌ مِنْ رِسَالَةٍ تَطْلُبُ رَمْزَ البنك', 'bank_impersonation');
  assert.equal(plain, decorated);
  assert.equal(titleKey('الاحتيال'), titleKey('الإحتيال'));
  assert.notEqual(plain, dedupeKey('تحذير من رسالة تطلب رمز البنك', 'phishing'));
  assert.notEqual(plain, dedupeKey('تحذير آخر تماما', 'bank_impersonation'));
});

test('scrub: contact details and links never reach the database', () => {
  const dirty =
    'اتصل على +212 612 345 678 أو 0612345678، راسل scam@example.com، حسابه @fraudster، والرابط https://evil.example/x ورقمه MA64011519000001234567890123';
  const clean = scrub(dirty);
  assert.doesNotMatch(clean, /612 345 678/);
  assert.doesNotMatch(clean, /0612345678/);
  assert.doesNotMatch(clean, /scam@example\.com/);
  assert.doesNotMatch(clean, /@fraudster/);
  assert.doesNotMatch(clean, /evil\.example/);
  assert.doesNotMatch(clean, /MA64011519000001234567890123/);
  assert.match(clean, /\[رقم\]/);
  assert.match(clean, /\[بريد\]/);
  assert.match(clean, /\[حساب\]/);
  assert.match(clean, /\[رابط\]/);
});

test('candidate: a row the schema will accept, and never approved', () => {
  const item = {
    title: 'بين الإغراء المالي والتلاعب النفسي .. كيف يستدرج ضحايا التسويق الهرمي؟',
    text: 'يواصل التسويق الهرمي استدراج ضحايا جدد عبر مجموعات واتساب، ويعرض أرباحًا مضمونة مقابل ضم أعضاء جدد إلى الشبكة.',
    url: 'https://example.ma/g',
    published_at: '2026-12-22T10:00:00.000Z',
    source: NEWS,
  };
  const candidate = buildCandidate(item);
  assert.equal(candidate.status, 'candidate');
  assert.equal(candidate.scam_type, 'pyramid_scheme');
  assert.equal(candidate.confidence, 'high');
  assert.equal(candidate.lang, 'ar');
  assert.equal(candidate.source_kind, 'news');
  assert.equal(candidate.source_published_at, '2026-12-22T10:00:00.000Z');
  assert.ok(candidate.warning_signs.length >= 1);
  assert.ok(candidate.what_to_do.length >= 1);
  assert.match(candidate.dedupe_key, /^[0-9a-f]{64}$/);
  // Everything the migration constrains has to be inside the constraint.
  const allowed = new Set([
    'bank_impersonation', 'whatsapp_takeover', 'investment_fraud', 'pyramid_scheme',
    'gov_impersonation', 'delivery_scam', 'prize_scam', 'job_scam', 'sextortion', 'phishing',
  ]);
  for (const type of allowed) assert.ok(typeof type === 'string');
  assert.ok(allowed.has(candidate.scam_type), 'scam_type must be one the migration allows');
});

test('write: candidates go in with the dedupe done by the database', async () => {
  const calls = [];
  const fakeFetch = async (url, init) => {
    calls.push({ url, init });
    return { ok: true, status: 201, json: async () => [{ id: 1 }, { id: 2 }], text: async () => '' };
  };
  const rows = [{ dedupe_key: 'a' }, { dedupe_key: 'b' }];
  const inserted = await insertCandidates(rows, { url: 'https://db.example', key: 'service-key' }, asFetch(fakeFetch));
  assert.equal(inserted.length, 2);
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /\/rest\/v1\/radar_candidates\?on_conflict=dedupe_key$/);
  assert.equal(calls[0].init.method, 'POST');
  assert.match(calls[0].init.headers.prefer, /resolution=ignore-duplicates/);
  assert.match(calls[0].init.headers.prefer, /return=representation/);
  assert.equal(calls[0].init.headers.apikey, 'service-key');
  assert.equal(JSON.parse(calls[0].init.body).length, 2);
});

test('write: more than one batch is still one run, and a rejection is loud', async () => {
  const rows = Array.from({ length: 120 }, (_, index) => ({ dedupe_key: `k${index}` }));
  const sizes = [];
  const okFetch = async (url, init) => {
    sizes.push(JSON.parse(init.body).length);
    return { ok: true, status: 201, json: async () => [], text: async () => '' };
  };
  await insertCandidates(rows, { url: 'https://db.example', key: 'k' }, asFetch(okFetch));
  assert.deepEqual(sizes, [50, 50, 20]);

  const failing = async () => ({
    ok: false,
    status: 400,
    json: async () => ({}),
    text: async () => 'null value in column "title" violates not-null constraint',
  });
  await assert.rejects(
    () => insertCandidates([{ dedupe_key: 'x' }], { url: 'https://db.example', key: 'k' }, asFetch(failing)),
    /radar_candidates insert failed: HTTP 400 .*not-null/,
  );
});

test('write: the run row goes to radar_runs', async () => {
  let captured = null;
  const fakeFetch = async (url, init) => {
    captured = { url, init };
    return { ok: true, status: 201, json: async () => ({}), text: async () => '' };
  };
  await insertRun({ status: 'ok', sources_ok: 5 }, { url: 'https://db.example', key: 'k' }, asFetch(fakeFetch));
  assert.match(captured.url, /\/rest\/v1\/radar_runs$/);
  assert.equal(JSON.parse(captured.init.body).status, 'ok');
});

test('migration: the rules the collector relies on are in the SQL', () => {
  const path = fileURLToPath(new URL('../supabase_migration_radar.sql', import.meta.url));
  const sql = readFileSync(path, 'utf8');
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.radar_candidates/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.radar_runs/);
  // The conflict target of the insert.
  assert.match(sql, /CREATE UNIQUE INDEX IF NOT EXISTS radar_candidates_dedupe_key\s+ON public\.radar_candidates \(dedupe_key\)/);
  // Nothing reaches the app unreviewed.
  assert.match(sql, /CHECK \(status IN \('candidate', 'rejected'\) OR reviewed_at IS NOT NULL\)/);
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /REVOKE ALL ON public\.radar_candidates FROM anon, authenticated/);
  // Every scam_type the extractor can produce must be allowed by the check.
  for (const type of [
    'bank_impersonation', 'whatsapp_takeover', 'investment_fraud', 'pyramid_scheme',
    'gov_impersonation', 'delivery_scam', 'prize_scam', 'job_scam', 'sextortion', 'phishing',
  ]) {
    assert.ok(sql.includes(`'${type}'`), `${type} missing from the migration`);
  }
});

// ---------------------------------------------------------------------------
// The same radar, run from the app's cron instead of a CI runner.
//
// A sixty-second function has one rule the CLI never had: a source that hangs
// is a gap in the log, not a hung run. And a run that fails must not take the
// daily feed jobs down with it, which is why every source sits in its own
// try/catch and the run reports rather than throws.
// ---------------------------------------------------------------------------

import { runRadar } from '../radar-run.ts';

const page = (title: string) => `<rss><channel><item>
  <title>${title}</title><link>https://example.ma/a</link>
  <description>رسالة مزيفة تطلب رمز التحقق من البنك. لا تعطي أحدا الرمز.</description>
</item></channel></rss>`;

test('radar: a source that refuses is a reported gap, and the others still run', async () => {
  const fake = asFetch(async (url) => {
    if (String(url).includes('ammc')) return new Response('down', { status: 503 });
    return new Response(page('تحذير من رسالة نصبية تطلب رمز البنك'), { status: 200 });
  });
  const run = await runRadar({
    only: ['hespress_nsb', 'ammc'],
    dryRun: true,
    fetchImpl: fake,
    sourceBudgetMs: 2_000,
    deadlineMs: 5_000,
  });
  const byId = Object.fromEntries(run.sources.map((row) => [row.id, row]));
  assert.equal(byId.hespress_nsb.ok, true);
  assert.equal(byId.ammc.ok, false, 'the refused source is reported, not hidden');
  assert.match(String(byId.ammc.error), /503/);
  assert.equal(run.status, 'partial', 'one required source down is partial, not failed');
  assert.ok(run.totals.candidates >= 1);
});

test('radar: a dry run writes nothing, and a run with no database does too', async () => {
  const calls: string[] = [];
  const fake = asFetch(async (url, init) => {
    calls.push(`${init?.method ?? 'GET'} ${url}`);
    return new Response(page('تحذير من رسالة نصبية تطلب رمز البنك'), { status: 200 });
  });
  const run = await runRadar({ only: ['hespress_nsb'], fetchImpl: fake, sourceBudgetMs: 2_000, deadlineMs: 5_000 });
  assert.equal(run.dry_run, true, 'no supabase url means no write');
  assert.equal(run.totals.inserted, 0);
  assert.equal(calls.some((call) => call.includes('/rest/v1/')), false, 'nothing was posted');
});

test('radar: the database takes the candidates and the run row records the numbers', async () => {
  const posted: { url: string; body: any }[] = [];
  const fake = asFetch(async (url, init) => {
    if (String(url).includes('/rest/v1/radar_candidates')) {
      const body = JSON.parse(String(init?.body ?? '[]'));
      posted.push({ url: String(url), body });
      return new Response(JSON.stringify(body.map((row: any, index: number) => ({ id: index + 1, ...row }))), { status: 201 });
    }
    if (String(url).includes('/rest/v1/radar_runs')) {
      posted.push({ url: String(url), body: JSON.parse(String(init?.body ?? '{}')) });
      return new Response('', { status: 201 });
    }
    return new Response(page('تحذير من رسالة نصبية تطلب رمز البنك'), { status: 200 });
  });
  const run = await runRadar({
    only: ['hespress_nsb'],
    supabaseUrl: 'https://db.example',
    supabaseKey: 'service-key',
    fetchImpl: fake,
    sourceBudgetMs: 2_000,
    deadlineMs: 5_000,
  });
  assert.equal(run.dry_run, false);
  assert.ok(run.totals.inserted >= 1);
  const candidates = posted.find((call) => call.url.includes('radar_candidates'));
  assert.ok(candidates, 'the candidates were posted');
  assert.equal(candidates?.body.every((row: any) => row.status === 'candidate'), true, 'nothing is published by the collector');
  const runRow = posted.find((call) => call.url.includes('radar_runs'));
  assert.equal(runRow?.body.status, run.status);
  assert.equal(runRow?.body.inserted, run.totals.inserted);
});

test('radar: a run that reads nothing is failed, so a silent radar is never green', async () => {
  const fake = asFetch(async () => new Response('<rss><channel></channel></rss>', { status: 200 }));
  const run = await runRadar({ only: ['hespress_nsb'], dryRun: true, fetchImpl: fake, sourceBudgetMs: 2_000, deadlineMs: 5_000 });
  assert.equal(run.status, 'failed');
  assert.match(run.reasons.join(' '), /no items were read/);
});
