// The contact page, as a person who has not signed up meets it.
//
// The privacy policy and the terms point at this page, and the person reading
// them is usually not signed in: the documents are public, so the way to write
// to the operator has to work without a session. That is what this test holds:
// the page renders with no session at all, it asks a signed-out sender for an
// address a reply can reach, and it names the three things the documents say a
// person may ask for.
//
// It renders the real component rather than reading its source, because the
// failure this guards against is a screen that throws or draws nothing when
// there is no session.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';

import { ContactPage } from '../src/components/ContactPage.tsx';
import { CONTACT_EMAIL } from '../src/lib/operator.ts';

function render(props: { language: 'English' | 'Arabic'; signedIn?: boolean }): string {
  return renderToStaticMarkup(
    createElement(MemoryRouter, null, createElement(ContactPage, { ...props, onLanguage: () => {} })),
  );
}

test('the contact page renders for a signed-out visitor', () => {
  const html = render({ language: 'English' });

  assert.match(html, /Contact us/);
  // The form itself: a subject, a message and a button that sends them.
  assert.match(html, /Subject/);
  assert.match(html, /Your message/);
  assert.match(html, /<textarea/);
  assert.match(html, />Send</);
  // With no account there is no address on file, so the page asks for one.
  assert.match(html, /Your email/);
  assert.match(html, /type="email"/);
});

test('the page names the three requests the documents promise', () => {
  const html = render({ language: 'English' });
  assert.match(html, /a copy of the data held about your account/);
  assert.match(html, /a correction to something in your account/);
  assert.match(html, /your account and its data to be deleted/);
  // A signed-out sender is told how the request gets matched to an account.
  assert.match(html, /write from the address on the account/);
});

test('the page prints the operator address and no other', () => {
  // The form alone was not enough: people want a direct way to write, so the
  // address the documents name is printed beside it. The guard that stays is
  // that it is the operator's address from operator.ts and nothing else - no
  // second address, no address typed into this component, and no mail client
  // opening on a phone where the app is not installed.
  for (const language of ['English', 'Arabic'] as const) {
    const html = render({ language });
    const found = html.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) ?? [];
    assert.deepEqual([...new Set(found)], [CONTACT_EMAIL], `${language} must print only the operator address`);
    // The printed address is also the link, so a phone opens the mailbox the
    // person already has. Nothing else may be linked.
    const links = html.match(/mailto:[^"']+/gi) ?? [];
    assert.deepEqual([...new Set(links)], [`mailto:${CONTACT_EMAIL}`], `${language} must link only the operator address`);
  }
});

test('a signed-in sender is not asked for an address the account already has', () => {
  const html = render({ language: 'English', signedIn: true });
  assert.match(html, /Contact us/);
  assert.equal(/Your email/.test(html), false);
  assert.equal(/type="email"/.test(html), false);
  // The signed-in person is pointed at the button that already exists.
  assert.match(html, /Deleting your account is also a button in Settings/);
});

test('the page is Arabic and right to left when Arabic is chosen', () => {
  const html = render({ language: 'Arabic' });
  assert.match(html, /dir="rtl"/);
  assert.match(html, /تواصل معنا/);
  assert.match(html, /بريدك الإلكتروني/);
  assert.match(html, /الموضوع/);
  assert.match(html, /حذف حسابك وبياناته/);
});

test('the page is reachable from the app, the documents and the front door', () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const read = (path: string) => readFileSync(`${root}${path}`, 'utf8');

  // The route is public: it sits beside /terms and /privacy, not behind the
  // signed-in dashboard.
  const app = read('src/App.tsx');
  assert.match(app, /<Route\s+path="\/contact"/);
  assert.match(app, /<ContactPage[\s\S]{0,200}?signedIn=\{Boolean\(user\)\}/);

  // The two documents point at it, and so does the footer of the sign-in page.
  assert.match(read('src/components/LegalPage.tsx'), /to="\/contact"/);
  assert.match(read('src/components/login-v3/shared.tsx'), /to="\/contact"/);
  // The about screen already carried the link; it used to land on the home page.
  assert.match(read('src/components/AboutScreen.tsx'), /href: '\/contact'/);
});
