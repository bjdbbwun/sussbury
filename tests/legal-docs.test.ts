// The terms and the privacy policy, in the six languages the app speaks.
//
// The Arabic is the original; the other five are written from it. A translation
// that quietly drops a section, or that keeps a paragraph in the original
// language because it was never translated, is worse than a missing document:
// the person reads it as something they agreed to. So the shape is checked
// against the Arabic - same sections, in the same order, same number of
// paragraphs - and a Latin document may not contain an Arabic letter.

import test from 'node:test';
import assert from 'node:assert/strict';

import { PRIVACY_AR, TERMS_AR, type LegalSection } from '../src/i18n/legal-docs.ts';
import {
  PRIVACY_DE, PRIVACY_EN, PRIVACY_ES, PRIVACY_FR, PRIVACY_NL,
  TERMS_DE, TERMS_EN, TERMS_ES, TERMS_FR, TERMS_NL,
} from '../src/i18n/legal-docs-i18n.ts';
import { CONTACT_EMAIL, OPERATOR_NAME } from '../src/lib/operator.ts';

const LATIN = {
  English: { terms: TERMS_EN, privacy: PRIVACY_EN },
  French: { terms: TERMS_FR, privacy: PRIVACY_FR },
  Spanish: { terms: TERMS_ES, privacy: PRIVACY_ES },
  German: { terms: TERMS_DE, privacy: PRIVACY_DE },
  Dutch: { terms: TERMS_NL, privacy: PRIVACY_NL },
} as const;

function check(doc: LegalSection[], name: string): void {
  assert.ok(doc.length > 0, `${name} is empty`);
  for (const [index, section] of doc.entries()) {
    assert.ok(section.heading.trim().length > 0, `${name}: section ${index} has no heading`);
    assert.ok(section.body.length > 0, `${name}: «${section.heading}» has no paragraphs`);
    for (const [line, paragraph] of section.body.entries()) {
      assert.ok(paragraph.trim().length > 0, `${name}: «${section.heading}» paragraph ${line} is empty`);
    }
  }
}

test('both documents are written and every section has text', () => {
  check(TERMS_AR, 'terms (Arabic)');
  check(PRIVACY_AR, 'privacy (Arabic)');
  for (const [language, docs] of Object.entries(LATIN)) {
    check(docs.terms, `terms (${language})`);
    check(docs.privacy, `privacy (${language})`);
  }
});

test('every language carries the same sections, in the same order', () => {
  for (const [language, docs] of Object.entries(LATIN)) {
    for (const kind of ['terms', 'privacy'] as const) {
      const original = kind === 'terms' ? TERMS_AR : PRIVACY_AR;
      const translated = docs[kind];
      assert.equal(translated.length, original.length, `${language} ${kind}: ${translated.length} sections instead of ${original.length}`);
      for (const [index, section] of original.entries()) {
        const other = translated[index];
        assert.ok(other, `${language} ${kind}: section ${index} «${section.heading}» is missing`);
        assert.equal(
          other.body.length,
          section.body.length,
          `${language} ${kind}: section ${index} has ${other.body.length} paragraphs instead of ${section.body.length}`,
        );
      }
    }
  }
});

test('a Latin document holds no Arabic letter, so no paragraph was left untranslated', () => {
  const arabic = /[\u0600-\u06FF]/;
  for (const [language, docs] of Object.entries(LATIN)) {
    for (const kind of ['terms', 'privacy'] as const) {
      for (const section of docs[kind]) {
        assert.equal(arabic.test(section.heading), false, `${language} ${kind}: heading «${section.heading}» is still Arabic`);
        for (const paragraph of section.body) {
          assert.equal(arabic.test(paragraph), false, `${language} ${kind}: «${section.heading}» keeps an Arabic paragraph`);
        }
      }
    }
  }
});

test('every language names the operator and the one mailbox', () => {
  for (const [name, docs] of Object.entries({ Arabic: { terms: TERMS_AR, privacy: PRIVACY_AR }, ...LATIN })) {
    for (const kind of ['terms', 'privacy'] as const) {
      const text = docs[kind].flatMap((section) => [section.heading, ...section.body]).join('\n');
      assert.ok(text.includes(OPERATOR_NAME), `${name} ${kind} never names the operator`);
      assert.ok(text.includes(CONTACT_EMAIL), `${name} ${kind} never gives the mailbox`);
    }
  }
});
