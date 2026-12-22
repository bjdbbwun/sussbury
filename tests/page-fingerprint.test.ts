import test from 'node:test';
import assert from 'node:assert/strict';

import {
  classify,
  compareFingerprints,
  fingerprintPage,
  matchTemplate,
  SAME_TEMPLATE_SCORE,
  type KnownTemplate,
} from '../src/lib/page-fingerprint.ts';
import { BRAND_TEMPLATES } from '../src/lib/brand-templates.ts';

// A login page of the shape a Moroccan bank clone copies: a card number and a
// password, a submit control, a form that posts back to itself.
const LOGIN = `<!doctype html><html><head><title>Espace client</title></head><body>
  <form method="post" action="/connexion">
    <input type="text" name="identifiant" placeholder="Identifiant">
    <input type="password" name="motdepasse" placeholder="Mot de passe">
    <button type="submit">Se connecter</button>
  </form>
</body></html>`;

// The same page as a copy ships it: other colours, other words, another title,
// one field moved. Nothing about the structure a person is asked to fill in has
// changed.
const LOGIN_COPY = `<!doctype html><html><head><title>Vérification du compte</title>
  <style>.card{background:#0a5;color:#fff}.b{border:2px solid #0a5}</style></head><body>
  <div class="card"><h1>تأكيد الحساب</h1>
  <form method="post" action="https://cih-secure.example/verif" class="b">
    <input type="password" name="motdepasse" placeholder="كلمة المرور">
    <input type="text" name="identifiant" placeholder="رقم الحساب">
    <button type="submit">تأكيد</button>
  </form></div>
</body></html>`;

// An ordinary page with no form at all.
const ARTICLE = `<!doctype html><html><head><title>Comment protéger son compte</title></head><body>
  <article><h1>Conseils</h1><p>Ne partagez jamais votre mot de passe.</p></article>
</body></html>`;

const template: KnownTemplate = {
  id: 'bank-login',
  brand: 'Bank',
  officialDomains: ['bank.ma'],
  source: 'https://www.bank.ma/connexion',
  capturedAt: '2026-12-22',
  fingerprint: fingerprintPage(LOGIN),
};

test('a new domain built like a known page is found', () => {
  const finding = matchTemplate(fingerprintPage(LOGIN_COPY), [template], 'cih-secure.example');
  assert.ok(finding, 'no finding at all');
  assert.equal(finding?.match, 'same-template');
  assert.equal(finding?.template.brand, 'Bank');
  assert.ok((finding?.comparison.score ?? 0) >= SAME_TEMPLATE_SCORE, `score ${finding?.comparison.score}`);
});

test('colours, wording and a moved field do not break the fingerprint', () => {
  const comparison = compareFingerprints(fingerprintPage(LOGIN), fingerprintPage(LOGIN_COPY));
  assert.equal(classify(comparison), 'same-template', JSON.stringify(comparison));
  assert.equal(comparison.fields, 1, 'the field names are the same two names');
});

test('an ordinary page matches nothing', () => {
  const finding = matchTemplate(fingerprintPage(ARTICLE), [template], 'blog.example');
  assert.equal(finding, null);
});

test('a page with no form is not compared at all', () => {
  const comparison = compareFingerprints(fingerprintPage(ARTICLE), template.fingerprint);
  assert.equal(comparison.comparable, false);
  assert.equal(classify(comparison), 'none');
});

test('the brand’s own domain is never a copy of the brand', () => {
  const finding = matchTemplate(fingerprintPage(LOGIN), [template], 'www.bank.ma');
  assert.equal(finding, null, 'a page on the brand’s own domain was called a copy');
  const sub = matchTemplate(fingerprintPage(LOGIN), [template], 'connexion.bank.ma');
  assert.equal(sub, null, 'a subdomain of the brand was called a copy');
});

test('a page that shares one field name is not the same page', () => {
  const other = fingerprintPage(`<form action="/x"><input type="text" name="identifiant">
    <input type="text" name="nom"><input type="text" name="prenom"><input type="text" name="ville"></form>`);
  const comparison = compareFingerprints(template.fingerprint, other);
  assert.notEqual(classify(comparison), 'same-template', JSON.stringify(comparison));
});

// The four entries in the registry are real pages, captured from the brands' own
// sites on 22 December 2026. Two of them must not read as each other's copy:
// they are different banks, and a match between them would be a false accusation
// waiting to happen.
test('two real Moroccan home pages are not each other’s template', () => {
  const bmci = BRAND_TEMPLATES.find((entry) => entry.id === 'bmci-home');
  const credit = BRAND_TEMPLATES.find((entry) => entry.id === 'creditdumaroc-home');
  assert.ok(bmci && credit, 'the registry lost a real page');
  const comparison = compareFingerprints(bmci!.fingerprint, credit!.fingerprint);
  assert.notEqual(classify(comparison), 'same-template', JSON.stringify(comparison));
  assert.ok(comparison.score < 70, `score ${comparison.score}`);
});
