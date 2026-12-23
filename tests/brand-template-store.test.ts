// ---------------------------------------------------------------------------
// The templates come from the table, and the code constant is only a fallback.
//
// The rule this file holds is the one the whole change is for: if the database
// answers, its rows are what the engine uses - even when they differ from the
// constant. A test that only proved "the constant is still there" would pass on
// a version that never reads the table at all, which is exactly the regression
// to catch.
// ---------------------------------------------------------------------------

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { BRAND_TEMPLATES } from '../src/lib/brand-templates.js';
import { loadBrandTemplates, resetBrandTemplateCache, templateFromRow } from '../src/lib/brand-template-store.js';
import { fingerprintPage } from '../src/lib/page-fingerprint.js';

/** A store that answers with what the test gives it, and counts the reads. */
function fakeStore(result: { data?: unknown; error?: { message?: string } | null; throws?: boolean }) {
  const calls: string[] = [];
  return {
    calls,
    from(table: string) {
      calls.push(table);
      return {
        select(columns: string) {
          calls.push(columns);
          return {
            async eq(column: string, value: unknown) {
              calls.push(`${column}=${String(value)}`);
              if (result.throws) throw new Error('connection refused');
              return { data: result.data ?? null, error: result.error ?? null };
            },
          };
        },
      };
    },
  };
}

function rowFromTemplate(id: string) {
  const template = BRAND_TEMPLATES.find((entry) => entry.id === id)!;
  return {
    id: template.id,
    brand: template.brand,
    kind: template.kind,
    official_domains: template.officialDomains,
    source: template.source,
    captured_at: template.capturedAt,
    fingerprint: template.fingerprint,
  };
}

test('the table wins when it answers', async () => {
  resetBrandTemplateCache();
  const store = fakeStore({ data: [rowFromTemplate('bmci-home'), rowFromTemplate('creditagricole-login')] });
  const loaded = await loadBrandTemplates(store, { force: true });
  assert.equal(loaded.source, 'database');
  assert.deepEqual(loaded.templates.map((t) => t.id), ['bmci-home', 'creditagricole-login']);
  assert.deepEqual(store.calls, ['brand_templates', 'id,brand,kind,official_domains,source,captured_at,fingerprint', 'active=true']);
});

test('a row that differs from the constant is the one the engine gets', async () => {
  resetBrandTemplateCache();
  // A page captured after the release: same id, a different structure. If the
  // loader ever goes back to reading the constant, this test fails.
  const changed = rowFromTemplate('creditagricole-login');
  changed.fingerprint = { ...changed.fingerprint, names: ['identifiant', 'motdepasse'], types: ['text', 'password'] };
  const loaded = await loadBrandTemplates(fakeStore({ data: [changed] }), { force: true });
  assert.equal(loaded.source, 'database');
  assert.deepEqual(loaded.templates[0].fingerprint.names, ['identifiant', 'motdepasse']);
  assert.notDeepEqual(loaded.templates[0].fingerprint.names, BRAND_TEMPLATES.find((t) => t.id === 'creditagricole-login')!.fingerprint.names);
});

test('a table that does not answer falls back to the code, and says why', async () => {
  for (const result of [{ error: { message: 'relation does not exist' } }, { throws: true }, { data: [] }]) {
    resetBrandTemplateCache();
    const loaded = await loadBrandTemplates(fakeStore(result), { force: true });
    assert.equal(loaded.source, 'code');
    assert.equal(loaded.templates.length, BRAND_TEMPLATES.length);
    assert.ok(loaded.reason && loaded.reason.length > 0, 'the fallback must carry a reason');
  }
});

test('a row without a usable fingerprint is skipped, not passed on', async () => {
  resetBrandTemplateCache();
  const good = rowFromTemplate('bmci-home');
  const noFields = { ...rowFromTemplate('cashplus-home'), fingerprint: { forms: 1 } };
  const noDomains = { ...rowFromTemplate('creditdumaroc-home'), official_domains: [] };
  const loaded = await loadBrandTemplates(fakeStore({ data: [good, noFields, noDomains] }), { force: true });
  assert.equal(loaded.source, 'database');
  assert.deepEqual(loaded.templates.map((t) => t.id), ['bmci-home']);
});

test('the row reader refuses what the matcher cannot use', () => {
  assert.equal(templateFromRow(null), null);
  assert.equal(templateFromRow({}), null);
  assert.equal(templateFromRow({ id: 'x', brand: 'X', source: 's', official_domains: ['x.ma'] }), null);
  const ok = templateFromRow(rowFromTemplate('creditagricole-login'));
  assert.ok(ok);
  assert.equal(ok?.kind, 'login');
  assert.equal(ok?.capturedAt, '2026-12-22');
});

test('the templates are read once per five minutes, not once per scan', async () => {
  resetBrandTemplateCache();
  const store = fakeStore({ data: [rowFromTemplate('bmci-home')] });
  const start = 1_000_000;
  await loadBrandTemplates(store, { now: start });
  const afterFirst = store.calls.length;
  await loadBrandTemplates(store, { now: start + 60_000 });
  assert.equal(store.calls.length, afterFirst, 'a second scan inside the window re-read the table');
  await loadBrandTemplates(store, { now: start + 6 * 60_000 });
  assert.ok(store.calls.length > afterFirst, 'the window expired and the table was not read again');
});

test('the seed carries every template the code knows, unchanged', () => {
  const sql = fs.readFileSync(path.join(process.cwd(), 'supabase_migration_brand_templates.sql'), 'utf8');
  for (const template of BRAND_TEMPLATES) {
    assert.ok(sql.includes(`('${template.id}'`), `${template.id} is missing from the seed`);
    assert.ok(sql.includes(JSON.stringify(template.fingerprint)), `${template.id} carries a different fingerprint in the seed`);
  }
  // And nothing extra that the code does not know: a seed row with no code
  // counterpart is a page nobody captured.
  const seeded = [...sql.matchAll(/^\s*\('([a-z0-9-]+)',/gm)].map((match) => match[1]);
  assert.deepEqual(seeded.sort(), BRAND_TEMPLATES.map((t) => t.id).sort());

  assert.match(sql, /create table if not exists public\.brand_templates/);
  assert.match(sql, /enable row level security/);
  assert.match(sql, /revoke all on public\.brand_templates from anon, authenticated/);
  assert.match(sql, /on conflict \(id\) do update set/);
});

test('the seeded fingerprints are ones the matcher can compare', () => {
  for (const template of BRAND_TEMPLATES) {
    const rebuilt = fingerprintPage(
      `<!doctype html><html><head><title>${'mot '.repeat(template.fingerprint.titleWords).trim()}</title></head><body>` +
        `<form action="${template.fingerprint.actions[0] ?? ''}">` +
        template.fingerprint.types
          .map((type, i) => `<input type="${type}"${template.fingerprint.names[i] ? ` name="${template.fingerprint.names[i]}"` : ''}>`)
          .join('') +
        `</form></body></html>`,
    );
    assert.deepEqual(rebuilt.names.slice().sort(), template.fingerprint.names.slice().sort(), template.id);
  }
});
