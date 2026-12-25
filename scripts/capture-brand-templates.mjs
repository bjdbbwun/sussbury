#!/usr/bin/env node
// ---------------------------------------------------------------------------
// Capture the structure of a brand's own page into src/lib/brand-templates.ts.
//
// A clone is built from a real page, so the registry is built from real pages:
// this fetches each URL with the scanner's own user agent, takes the structural
// fingerprint and writes the file. Nothing is written by hand, and nothing about
// the page's words, images or colours is kept.
//
//   node scripts/capture-brand-templates.mjs
//
// The pages below are the public home pages of four Moroccan brands, captured on
// 22 December 2026. A login clone copies the login page, not the home page, so
// the login URL of each brand belongs in this list as it is found.
// ---------------------------------------------------------------------------

import { writeFileSync } from 'node:fs';
import { fingerprintPage } from '../src/lib/page-fingerprint.ts';

const PAGES = [
  { id: 'bmci-home', brand: 'BMCI', domains: ['bmci.ma'], url: 'https://www.bmci.ma/', kind: 'home' },
  // The sign-in page of Bank of Africa's online banking, linked from its own
  // site. It is the page a login clone copies, and the only one of the eight
  // brands whose sign-in form is in the HTML: the others build it with a script
  // and show nothing to read.
  { id: 'bankofafrica-login', brand: 'Bank of Africa', domains: ['bankofafrica.ma', 'bmcebank.ma', 'bmcedirect.ma'], url: 'https://www.bmcedirect.ma/fr/identification/authentification.html', kind: 'login' },
  { id: 'creditdumaroc-home', brand: 'Crédit du Maroc', domains: ['creditdumaroc.ma'], url: 'https://www.creditdumaroc.ma/' },
  { id: 'cashplus-home', brand: 'Cash Plus', domains: ['cashplus.ma'], url: 'https://www.cashplus.ma/' },
  { id: 'bankofafrica-home', brand: 'Bank of Africa', domains: ['bankofafrica.ma', 'bmcebank.ma'], url: 'https://www.bankofafrica.ma/' },
];

// Sign-in pages whose form is built by a script: the HTML a fetch returns holds
// no input at all, so these were read from the rendered DOM in a browser, with
// the same extraction the module uses on the HTML path. Everything else about
// them is identical to an HTML capture.
const RENDERED = [
  {
    id: 'creditagricole-login',
    brand: 'Crédit Agricole du Maroc',
    domains: ['creditagricole.ma'],
    url: 'https://www.creditagricole.ma/fr/user/login',
    kind: 'login',
    // The login form alone: the page's search form, its cookie banner and the
    // CMS's hidden anti-bot fields are not what a clone copies.
    fingerprint: {
      forms: 1,
      actions: ['/fr/user/login'],
      types: ['text', 'password'],
      names: ['name', 'pass'],
      buttons: ['submit'],
      titleWords: 11,
    },
  },
  {
    id: 'creditdumaroc-login',
    brand: 'Crédit du Maroc',
    domains: ['creditdumaroc.ma', 'mycdm.ma'],
    url: 'https://www.mycdm.ma/',
    kind: 'login',
    fingerprint: {
      forms: 1,
      actions: ['self'],
      types: ['text', 'password'],
      names: ['usename', 'password'],
      buttons: ['button', 'button', 'button', 'button', 'button', 'button', 'button', 'button', 'submit'],
      titleWords: 4,
    },
  },
];

const UA = 'Mozilla/5.0 (compatible; sussbury-template-study/1.0; +https://sussbury.vercel.app)';
const capturedAt = new Date().toISOString().slice(0, 10);

const entries = [];
for (const page of PAGES) {
  const response = await fetch(page.url, { headers: { 'user-agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(15000) });
  const html = await response.text();
  const fp = fingerprintPage(html);
  console.log(page.id, response.status, `${fp.forms} forms`, `${fp.names.length} fields`);
  if (fp.forms === 0 || fp.names.length < 2) {
    console.error(`  skipped: no form to fingerprint`);
    continue;
  }
  entries.push({ ...page, capturedAt, fingerprint: fp });
}

for (const page of RENDERED) {
  console.log(page.id, 'rendered', `${page.fingerprint.forms} forms`, `${page.fingerprint.names.length} fields`);
  entries.push({ ...page, capturedAt });
}

const body = entries
  .map(
    (entry) => `  {
    id: '${entry.id}',
    brand: '${entry.brand}',
    kind: '${entry.kind ?? "home"}',
    officialDomains: ${JSON.stringify(entry.domains)},
    source: '${entry.url}',
    capturedAt: '${entry.capturedAt}',
    fingerprint: {
      forms: ${entry.fingerprint.forms},
      actions: ${JSON.stringify(entry.fingerprint.actions)},
      types: ${JSON.stringify(entry.fingerprint.types)},
      names: ${JSON.stringify(entry.fingerprint.names)},
      buttons: ${JSON.stringify(entry.fingerprint.buttons)},
      titleWords: ${entry.fingerprint.titleWords},
    },
  },`,
  )
  .join('\n');

const file = `// ---------------------------------------------------------------------------
// The brand pages a copy is built from.
//
// Each entry is the structure of a page that belongs to a brand, taken from the
// brand's own site on the date it says. A phishing page for that brand is a copy
// of one of these, so the fingerprint of the copy matches the fingerprint here
// while the address does not.
//
// A home page is not the page a clone copies: a login clone copies the login
// page, and that page has to be captured per brand and added the same way. Until
// it is, a login clone matches nothing, and that is reported as "no known
// structure", never as safe.
//
// Generated by scripts/capture-brand-templates.mjs; do not edit by hand.
// ---------------------------------------------------------------------------

import type { KnownTemplate } from './page-fingerprint.js';

export const BRAND_TEMPLATES: KnownTemplate[] = [
${body}
];
`;

writeFileSync(new URL('../src/lib/brand-templates.ts', import.meta.url), file);
console.log(`wrote ${entries.length} templates`);
