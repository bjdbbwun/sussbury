// ---------------------------------------------------------------------------
// A lookalike of a Moroccan bank must never come back "safe".
//
// cih-bank.com carries CIH Bank's name, is not the bank, and the engine called
// it safe. The impersonation signal fired, at medium — a name that resembles a
// brand is a lead, not a finding — and a lead on its own does not reach the
// suspicious threshold, so a page with nothing else wrong on it was reported as
// fine. A person typing the lookalike of their own bank was told it was safe.
//
// The weight stays medium. What changes is the floor: a brand's name in a host
// that is not that brand's can be suspicious or dangerous, never safe.
//
// A short alias is the exception, and it is a measured one: "cih" is CIH Bank
// and it is also a catalogue company in Japan (cih.jp, 200, its own site), and
// "cmi" belongs to a packaging company in the United States (cmi.com, 200). A
// three-letter alias counts only next to a lure word — the same rule the
// Cloudflare worker already applies to the same list, so the project keeps one
// definition of what a lure word is.
// ---------------------------------------------------------------------------

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { brandNameFloor, decideVerdict, isBrandOwnedHost, type Signal } from '../signals.ts';
import { moroccanBrandInHost, moroccanBrandInTitle } from '../moroccan-brands.ts';
import { IMPERSONATION_WORDS, lureWordIn } from '../src/lib/impersonation-words.ts';

/** The floor as the engine applies it, for one host. */
function floorFor(host: string, verdict: 'safe' | 'suspicious' = 'safe', score: number | null = 15) {
  const brand = moroccanBrandInHost(host);
  return brandNameFloor(verdict, score, { brand, owned: Boolean(isBrandOwnedHost(host)) });
}

test('a lookalike of a Moroccan bank is not safe', () => {
  // The signals cih-bank.com records when nothing else fires: the brand name,
  // and nothing more.
  const brand = moroccanBrandInHost('cih-bank.com');
  assert.ok(brand, 'the brand name was not recognised in cih-bank.com');
  const signals: Signal[] = [{ code: 'BRAND_IMPERSONATION', severity: 'medium', params: { brand: brand.name } }];
  const decided = decideVerdict(signals, true, []);
  assert.equal(decided.verdict, 'safe'); // what the engine does on the weight alone
  assert.equal(floorFor('cih-bank.com').verdict, 'suspicious');
  assert.equal(floorFor('cih-bank.com').riskScore, 25);
});

test('a full brand name needs no lure word', () => {
  for (const host of ['attijari-secure.com', 'attijariwafabank.cn', 'baridbank.com', 'marh-inwi-myapp-my-login.ph']) {
    assert.ok(moroccanBrandInHost(host), `${host} was not recognised`);
    assert.equal(floorFor(host).verdict, 'suspicious', host);
  }
});

test('a short alias with a lure word is a lookalike', () => {
  assert.equal(floorFor('cih-bank.com').verdict, 'suspicious');
  assert.equal(floorFor('cih.secure-login.com').verdict, 'suspicious');
  assert.equal(floorFor('cmi-verification.com').verdict, 'suspicious');
  assert.equal(floorFor('bcp.paiement.ma').verdict, 'suspicious');
});

test('a short alias alone is a company, not a bank', () => {
  // The two real ones, both answering 200 with their own sites.
  assert.equal(floorFor('cih.jp').verdict, 'safe');
  assert.equal(floorFor('cmi.com').verdict, 'safe');
  // And the same shape with no lure word at all.
  assert.equal(floorFor('bcp.example').verdict, 'safe');
});

test('the bank own domains never reach the rule', () => {
  // cihbank.ma is CIH Bank's own site: the impersonation check never fires on
  // it, so there is no brand to floor.
  assert.equal(moroccanBrandInHost('cihbank.ma'), null);
  assert.equal(moroccanBrandInHost('www.attijariwafabank.com'), null);
  assert.equal(moroccanBrandInHost('albaridbank.ma'), null);
  assert.equal(floorFor('cihbank.ma').verdict, 'safe');
});

test('a lure word with no brand name in the host is not affected', () => {
  assert.equal(moroccanBrandInHost('login.example.com'), null);
  assert.equal(floorFor('login.example.com').verdict, 'safe');
  assert.equal(floorFor('secure-payment.example').verdict, 'safe');
});

test('the floor never lowers a verdict and never touches a finding', () => {
  assert.deepEqual(
    brandNameFloor('dangerous', 100, { brand: moroccanBrandInHost('cih-bank.com'), owned: false }),
    { verdict: 'dangerous', riskScore: 100 },
  );
  assert.deepEqual(
    brandNameFloor('unknown', null, { brand: moroccanBrandInHost('cih-bank.com'), owned: false }),
    { verdict: 'unknown', riskScore: null },
  );
  // A brand proven to own the host is untouched, whatever the host looks like.
  assert.deepEqual(
    brandNameFloor('safe', 5, { brand: moroccanBrandInHost('cih-bank.com'), owned: true }),
    { verdict: 'safe', riskScore: 5 },
  );
});

test('the lure words are one list, not two', () => {
  // The worker is uploaded as a single script and cannot import the module, so
  // it keeps a copy. This is the check that the copy is still a copy: parse the
  // set out of worker/sussbury-watch.js and compare it with the canonical list.
  const worker = fs.readFileSync(path.join(process.cwd(), 'worker/sussbury-watch.js'), 'utf8');
  const block = worker.match(/const IMPERSONATION_WORDS = new Set\(\[([\s\S]*?)\]\);/);
  assert.ok(block, 'the worker no longer defines IMPERSONATION_WORDS');
  const inWorker = new Set((block[1].match(/'[a-z]+'/g) ?? []).map((word) => word.slice(1, -1)));
  const canonical = new Set(IMPERSONATION_WORDS);
  assert.deepEqual([...inWorker].sort(), [...canonical].sort());
});

test('a lure word is found as a whole word, not as a substring', () => {
  assert.equal(lureWordIn('cih-bank.com'), 'bank');
  assert.equal(lureWordIn('mybanking.example'), null); // "banking" is a word, "mybanking" is not
  assert.equal(lureWordIn('banking.example'), 'banking');
  assert.equal(lureWordIn('cih.jp'), null);
});

test('a short alias in a page title is a name until a lure word joins it', () => {
  // The other half of the same rule, on the title. cih.jp's own title is
  // "カタログギフトのCIH株式会社": a catalogue company, and the engine called the
  // page dangerous on the strength of that word.
  assert.equal(moroccanBrandInTitle('カタログギフトのCIH株式会社', 'cih.jp'), null);
  assert.equal(moroccanBrandInTitle('CMI | Custom Made Inventory - Packaging', 'cmi.com'), null);
  // A page that copies the bank names it next to what it wants: the title is
  // then doing exactly what a phishing page does.
  assert.equal(moroccanBrandInTitle('CIH Bank - Connexion à votre compte', 'cih-login.xyz')?.id, 'cih');
  assert.equal(moroccanBrandInTitle('CIH | verification', 'cih-bank.com')?.id, 'cih');
  // A full name needs no lure word.
  assert.equal(moroccanBrandInTitle('Attijariwafa Bank', 'attijari-secure.com')?.id, 'attijariwafa');
});
