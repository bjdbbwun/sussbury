import test from 'node:test';
import assert from 'node:assert/strict';

import {
  classify,
  compareFingerprints,
  fingerprintPage,
  loginFormFingerprint,
  matchTemplate,
  SAME_TEMPLATE_SCORE,
  type KnownTemplate,
  type PageFingerprint,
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

/** A page built out of a fingerprint: the same fields, the same shape, nothing else. */
function pageFromFingerprint(fingerprint: PageFingerprint): string {
  const title = Array.from({ length: fingerprint.titleWords }, (_, i) => `mot${i}`).join(' ');
  const inputs = fingerprint.types
    .map((type, i) => `<input type="${type}"${fingerprint.names[i] ? ` name="${fingerprint.names[i]}"` : ''}>`)
    .join('');
  const forms = Array.from({ length: Math.max(1, fingerprint.forms) }, (_, i) =>
    i === 0
      ? `<form method="post" action="${fingerprint.actions[0] ?? ''}">${inputs}</form>`
      : `<form method="post" action="${fingerprint.actions[i] ?? ''}"></form>`,
  ).join('');
  const buttons = fingerprint.buttons.map((kind) => `<button type="${kind}"></button>`).join('');
  return `<!doctype html><html><head><title>${title}</title></head><body>${forms}${buttons}</body></html>`;
}

// ---------------------------------------------------------------------------
// Every template in the registry, both directions, in CI.
//
// The registry is the product here: a page nobody captured is a brand whose
// clones are never found. So each entry is held to the two cases that decide
// whether it is worth anything - a page built exactly like it, on a domain the
// brand does not own, must be named; the same page on the brand's own domain
// must never be.
// ---------------------------------------------------------------------------

test('every template in the registry: a copy on a foreign domain is named, the brand domain is not', () => {
  assert.ok(BRAND_TEMPLATES.length >= 7, `registry holds ${BRAND_TEMPLATES.length}`);
  assert.ok(BRAND_TEMPLATES.filter((entry) => entry.kind === 'login').length >= 3, 'three sign-in pages');
  for (const template of BRAND_TEMPLATES) {
    const page = pageFromFingerprint(template.fingerprint);
    const rebuilt = fingerprintPage(page);
    assert.deepEqual(rebuilt.names.slice().sort(), template.fingerprint.names.slice().sort(), `${template.id}: names`);

    const login = loginFormFingerprint(page);
    const copy = matchTemplate(rebuilt, [template], 'brand-verification.example', login);
    assert.ok(copy, `${template.id}: a copy of it matched nothing`);
    assert.equal(copy?.match, 'same-template', `${template.id}: ${copy?.comparison.score}`);
    assert.equal(copy?.comparison.score, 100, `${template.id} scored ${copy?.comparison.score}`);

    const owned = matchTemplate(rebuilt, [template], template.officialDomains[0], login);
    assert.equal(owned, null, `${template.id}: the brand's own domain was called a copy`);

    const subdomain = matchTemplate(rebuilt, [template], `www.${template.officialDomains[0]}`, login);
    assert.equal(subdomain, null, `${template.id}: a subdomain of the brand was called a copy`);
  }
});

test('every sign-in template asks for a secret, so a match on one is a high finding', () => {
  for (const template of BRAND_TEMPLATES.filter((entry) => entry.kind === 'login')) {
    const page = pageFromFingerprint(template.fingerprint);
    const finding = matchTemplate(fingerprintPage(page), [template], 'brand-verification.example');
    assert.ok(finding, template.id);
    assert.equal(classify(finding!.comparison), 'same-template', template.id);
  }
});

// ---------------------------------------------------------------------------
// The clone a sign-in template exists for, measured the way a clone ships.
//
// The first version of this work fingerprinted whole pages, and it failed the
// only case that matters: a real login clone carries the two or three fields a
// person fills, while the brand's page carries those plus a site search, a
// cookie banner and the CMS's hidden anti-bot fields. Every clone scored below
// the threshold. The templates are now the sign-in form alone, hidden inputs
// are dropped, and these tests hold that: a clone with the same field names, on
// a page full of furniture, is named; the same clone on the brand's own domain
// is not.
// ---------------------------------------------------------------------------

/** A clone: the brand's own fields, on a page that also has a search form. */
function clonePage(template: KnownTemplate): string {
  const fields = template.fingerprint.types
    .map((type, i) => `<input type="${type}"${template.fingerprint.names[i] ? ` name="${template.fingerprint.names[i]}"` : ''}>`)
    .join('');
  return `<!doctype html><html><head><title>Connexion securisee</title></head><body>
    <header><form action="/recherche"><input type="search" name="q"><button type="submit">Chercher</button></form></header>
    <main>
      <h1>Espace client</h1>
      <form method="post" action="${template.fingerprint.actions[0]}">
        ${fields}
        <input type="hidden" name="csrf_token" value="x">
        <input type="hidden" name="form_build_id" value="y">
        <button type="submit">Se connecter</button>
      </form>
    </main>
    <footer><form action="/newsletter"><input type="email" name="mail"><button type="submit">OK</button></form></footer>
  </body></html>`;
}

test('a sign-in clone on a foreign domain is named, on the brand domain it is not', () => {
  const logins = BRAND_TEMPLATES.filter((template) => template.kind === 'login');
  assert.ok(logins.length >= 3, `sign-in templates: ${logins.length}`);
  for (const template of logins) {
    const html = clonePage(template);
    const finding = matchTemplate(fingerprintPage(html), [template], 'secure-verification.example', loginFormFingerprint(html));
    assert.ok(finding, `${template.id}: the clone matched nothing`);
    assert.equal(finding?.match, 'same-template', `${template.id}: ${finding?.comparison.score}`);
    assert.ok((finding?.comparison.score ?? 0) >= SAME_TEMPLATE_SCORE, `${template.id} scored ${finding?.comparison.score}`);

    const owned = matchTemplate(fingerprintPage(html), [template], template.officialDomains[0], loginFormFingerprint(html));
    assert.equal(owned, null, `${template.id}: the brand's own domain was called a copy`);
  }
});

test('the hidden anti-bot fields do not decide whether a clone is found', () => {
  const template = BRAND_TEMPLATES.find((entry) => entry.id === 'creditagricole-login')!;
  const plain = `<!doctype html><html><head><title>Connexion</title></head><body>
    <form method="post" action="/fr/user/login"><input type="text" name="name"><input type="password" name="pass"><button type="submit">Se connecter</button></form></body></html>`;
  const withTokens = `<!doctype html><html><head><title>Connexion</title></head><body>
    <form method="post" action="/fr/user/login">
      <input type="hidden" name="form_build_id" value="abc">
      <input type="text" name="name"><input type="password" name="pass">
      <input type="hidden" name="captcha_token" value="def">
      <input type="hidden" name="csrf" value="ghi">
      <button type="submit">Se connecter</button>
    </form></body></html>`;
  for (const html of [plain, withTokens]) {
    const finding = matchTemplate(fingerprintPage(html), [template], 'verify-account.example', loginFormFingerprint(html));
    assert.ok(finding, 'the clone matched nothing');
    assert.equal(finding?.comparison.score, 100);
  }
});

test('a whole-page fingerprint would have missed the clone, which is why the form is read on its own', () => {
  const template = BRAND_TEMPLATES.find((entry) => entry.id === 'creditagricole-login')!;
  const html = clonePage(template);
  // The old contract: the whole page against the template. This is the number
  // that made the first version of this work useless on real sign-in pages.
  const wholePage = compareFingerprints(template.fingerprint, fingerprintPage(html));
  assert.ok(wholePage.score < SAME_TEMPLATE_SCORE, `whole page scored ${wholePage.score}`);
  // The form on its own finds it.
  const formOnly = compareFingerprints(template.fingerprint, loginFormFingerprint(html)!);
  assert.equal(formOnly.score, 100);
});
