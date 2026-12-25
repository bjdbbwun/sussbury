// The source inside a blocklist sentence is the evidence for the claim, so it
// has to be a name a person can read. The table keys it by the name the ingest
// job writes ("ma_brand_sweep"), which is what used to land on screen.
import test from 'node:test';
import assert from 'node:assert/strict';

import { renderReasons, renderStoredExplanation, sourceLabel } from '../src/lib/reasons.ts';

const hit = (source: string) => [{ code: 'LISTED_BLOCKLIST', severity: 'high' as const, params: { source } }];

test('the Arabic sentence names the list, not the table key', () => {
  const [line] = renderReasons(hit('ma_brand_sweep'), 'ar');
  assert.ok(line.includes('قائمة سوسبري'), line);
  assert.ok(!line.includes('ma_brand_sweep'), line);
});

test('the English sentence says whose list it is', () => {
  const [line] = renderReasons(hit('bank_sweep_2026-12-19'), 'en');
  assert.ok(line.includes("Sussbury's own list"), line);
  assert.ok(!line.includes('bank_sweep'), line);
});

test('every language has a label for every source we run', () => {
  const sources = [
    'ma_brand_sweep',
    'bank_sweep_2026-12-19',
    'ct_brand',
    'phishtank',
    'cert_polska',
    'destroylist',
    'destroylist_verified',
    'spam404',
    'urlhaus',
    'openphish',
    'phishing_army',
    'stevenblack',
    'urlscan_brand',
  ];
  for (const language of ['en', 'ar', 'fr', 'es', 'de', 'nl']) {
    for (const source of sources) {
      const label = sourceLabel(source, language);
      assert.ok(label && label !== source, `${language}: ${source} has no label`);
      const [line] = renderReasons(hit(source), language);
      assert.ok(!line.includes(source), `${language}: ${source} leaked into ${line}`);
    }
  }
});

test('a source we have no name for keeps its own name', () => {
  // Better a key a reader can search for than a vague label that hides who made
  // the claim.
  assert.equal(sourceLabel('some_new_feed', 'en'), 'some_new_feed');
  const [line] = renderReasons(hit('some_new_feed'), 'fr');
  assert.ok(line.includes('some_new_feed'), line);
});

test('the stored-explanation path maps the source too', () => {
  const text = renderStoredExplanation('LISTED_BLOCKLIST {"source":"ma_brand_sweep"}', 'en');
  assert.ok(text.includes("Sussbury's own list"), text);
  assert.ok(!text.includes('ma_brand_sweep'), text);
});

test('a signal without a source is untouched', () => {
  const [line] = renderReasons([{ code: 'BRAND_IMPERSONATION', severity: 'high', params: { brand: 'inwi' } }], 'ar');
  assert.ok(line.includes('inwi'), line);
  assert.equal(sourceLabel(undefined, 'ar'), '');
});
