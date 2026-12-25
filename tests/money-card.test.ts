// The money card's registry line.
//
// The rule the card carries is narrow and easy to get wrong in both
// directions: a number an institution publishes for its customers has to be
// named on the card, with what that number is for, and a number the registry
// does not know must produce no such line at all. The second half matters more
// than the first - a card that says "official" about a number nobody published
// is worse than a card that says nothing.
//
// The response below is the one production actually returned for +212522588888
// on 25 Dec 2026, kept verbatim so the test fails if the mapping stops reading
// a field the server sends.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { moneyCardFromResponse, type MoneyCheckResponse } from '../src/lib/money-card.ts';
import { OfficialLine } from '../src/components/OfficialLine.tsx';

const ATTIJARI: MoneyCheckResponse = {
  success: true,
  kind: 'phone',
  value: '+212522588888',
  display: '+212 522 588 888',
  reports: { count: 0, firstAt: null, lastAt: null, reasons: {} },
  spoofRisk: false,
  spoofNote: null,
  official: {
    institution: 'Attijariwafa Bank',
    institutionAr: 'التجاري وفا بنك',
    purpose: 'the customer service line',
    purposeAr: 'مركز الاتصال',
    category: 'bank',
    source: 'https://www.attijariwafabank.com/fr/contact-groupe',
  },
  reportedNumber: null,
} as MoneyCheckResponse;

const UNKNOWN_NUMBER: MoneyCheckResponse = {
  success: true,
  kind: 'phone',
  value: '+212600000000',
  display: '+212 600 000 000',
  reports: { count: 0, firstAt: null, lastAt: null, reasons: {} },
  spoofRisk: false,
  spoofNote: null,
  official: null,
  reportedNumber: null,
} as MoneyCheckResponse;

const TARGET = { kind: 'phone' as const, value: '+212522588888' };

test('the card keeps the institution the registry named', () => {
  const card = moneyCardFromResponse(ATTIJARI, TARGET, '+212 522 588 888');
  assert.equal(card.official?.institution, 'Attijariwafa Bank');
  assert.equal(card.official?.institutionAr, 'التجاري وفا بنك');
  assert.equal(card.official?.purposeAr, 'مركز الاتصال');
});

test('a number the registry does not know gets no official line', () => {
  const card = moneyCardFromResponse(UNKNOWN_NUMBER, { kind: 'phone', value: '+212600000000' }, '+212 600 000 000');
  assert.equal(card.official, null);
});

test('a response with no official field at all is not read as official', () => {
  const card = moneyCardFromResponse({ kind: 'phone', value: '+212600000000', reports: { count: 0 } }, TARGET, '+212 600 000 000');
  assert.equal(card.official, null);
});

test('the card draws the institution and its purpose, in Arabic', () => {
  const card = moneyCardFromResponse(ATTIJARI, TARGET, '+212 522 588 888');
  const html = renderToStaticMarkup(createElement(OfficialLine, { language: 'Arabic', official: card.official }));
  assert.match(html, /data-reason="OFFICIAL_SENDER"/);
  assert.match(html, /التجاري وفا بنك/);
  assert.match(html, /مركز الاتصال/);
});

test('the card draws nothing when the registry has nothing', () => {
  const card = moneyCardFromResponse(UNKNOWN_NUMBER, TARGET, '+212 600 000 000');
  const html = renderToStaticMarkup(createElement(OfficialLine, { language: 'Arabic', official: card.official }));
  assert.equal(html, '');
});

test('the English card names the institution and the line too', () => {
  const card = moneyCardFromResponse(ATTIJARI, TARGET, '+212 522 588 888');
  const html = renderToStaticMarkup(createElement(OfficialLine, { language: 'English', official: card.official }));
  assert.match(html, /Attijariwafa Bank/);
  assert.match(html, /the customer service line/);
});
