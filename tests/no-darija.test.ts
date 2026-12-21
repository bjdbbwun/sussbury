// The app speaks Modern Standard Arabic. Not Darija.
//
// This is the test that keeps it that way. It reads every Arabic string the
// product can show a person — the i18n tables, the legal pages, and the copy
// that lives inline in the components — and fails on the words that mark a
// sentence as Moroccan Darija rather than MSA. A complaint about Darija showing
// up in the app has come twice; a list of replacements fixes the day, and this
// fixes the next time.
//
// Two kinds of Arabic text are deliberately not scanned:
//   - src/lib/message-check.ts holds patterns that must MATCH Darija scam
//     messages. Removing Darija from them would stop the engine catching the
//     messages it exists to catch.
//   - src/proto is a design prototype, not a shipped screen.
//
// Three words from the usual Darija list are also left out on purpose, because
// they are ordinary MSA and appear in it here: غير (as in «غير صحيح», incorrect),
// ولا (as in «لا تُجب ولا ترسل», nor), ديك (inside «لديك», you have), and حاجة
// (as in «لا حاجة لكتابة شيء», no need).

import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** Words that make a sentence Darija. Matched as whole tokens, not substrings. */
export const DARIJA = [
  'واش', 'دابا', 'ديال', 'ديالك', 'دياك', 'بزاف', 'شحال', 'فين', 'علاش',
  'هاد', 'هادي', 'هادا', 'هادشي', 'كيدير', 'كتدير', 'غادي', 'ماشي',
  'خاصك', 'خاصنا', 'دير', 'صافي', 'كيفاش', 'شنو', 'آش', 'كاين', 'كاينة',
  'كاينين', 'مازال', 'توا', 'برشا', 'خويا', 'ابرو', 'نتا', 'نتوما',
  'بلي', 'كيوصل', 'جاوب', 'قالو', 'تصاد', 'تصادات', 'تزادش', 'عاود',
  'لقيناش', 'شي', 'ديالنا', 'كتحط', 'كيدخل',
];

const ROOTS = ['src/i18n', 'src/components', 'src/lib', 'src/constants', 'src/ui'];
const SKIP = new Set(['src/lib/message-check.ts']);
const ARABIC = /[\u0600-\u06FF]/;
const LETTERS = /[^\u0600-\u06FF\u0750-\u077F]+/;

function filesUnder(dir: string): string[] {
  let out: string[] = [];
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) out = out.concat(filesUnder(path));
    else if (/\.(ts|tsx)$/.test(entry)) out.push(path);
  }
  return out;
}

/** Comments are not copy: a note in Arabic is free to quote anything. */
function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
}

/** Every quoted string in the file that carries Arabic. */
export function arabicStrings(source: string): string[] {
  const found: string[] = [];
  const pattern = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source)) !== null) {
    const value = match[1] ?? match[2] ?? match[3] ?? '';
    if (ARABIC.test(value)) found.push(value);
  }
  return found;
}

/** The tokens of a sentence, with the one-letter prefixes Arabic glues on. */
function tokensOf(text: string): string[] {
  const out: string[] = [];
  for (const token of text.split(LETTERS)) {
    if (!token) continue;
    out.push(token);
    if (token.length > 2 && 'وفبلك'.includes(token[0])) out.push(token.slice(1));
  }
  return out;
}

/** The Darija words in one sentence. */
export function darijaIn(text: string): string[] {
  const tokens = new Set(tokensOf(text));
  return DARIJA.filter((word) => tokens.has(word));
}

test('no Arabic string the product shows is Darija', () => {
  const offences: string[] = [];
  for (const root of ROOTS) {
    for (const file of filesUnder(root)) {
      if (SKIP.has(file)) continue;
      const source = stripComments(readFileSync(file, 'utf8'));
      for (const value of arabicStrings(source)) {
        const bad = darijaIn(value);
        if (bad.length > 0) offences.push(`${file}: [${bad.join(', ')}] ${value.slice(0, 90)}`);
      }
    }
  }
  assert.deepEqual(offences, [], `Darija found in shipped Arabic copy:\n${offences.join('\n')}`);
});

test('the detector itself works', () => {
  // A test that cannot fail proves nothing: these are the sentences that were
  // actually shipped and had to be rewritten.
  assert.deepEqual(darijaIn('هادا صح'), ['هادا']);
  assert.deepEqual(darijaIn('شنو صار؟'), ['شنو']);
  assert.deepEqual(darijaIn('ما كاين حتى مثال بعد. جاوب تحت نتيجة.'), ['كاين', 'جاوب']);

  // And it does not fire on MSA that merely looks close.
  assert.deepEqual(darijaIn('هذا صحيح'), []);
  assert.deepEqual(darijaIn('لم نجد شيئاً'), []);
  assert.deepEqual(darijaIn('لا تُجب ولا ترسل مالاً'), []);
  assert.deepEqual(darijaIn('لديك خمس ثوانٍ'), []);
  assert.deepEqual(darijaIn('المدير العام'), []);
});
