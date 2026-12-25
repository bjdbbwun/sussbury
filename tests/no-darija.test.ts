import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { darijaInText } from './darija.js';

// The app speaks Modern Standard Arabic. Not Moroccan Darija, not a mix.
//
// This test reads every string literal in the client and the server, and fails
// on the words that only exist in Darija. It is deliberately blunt: a banned
// word inside an Arabic string is a failure, whoever wrote it and whatever the
// sentence was trying to say. Fix the sentence, not the list.

const ROOT = fileURLToPath(new URL('..', import.meta.url));
/**
 * Files whose Arabic is matched against a message, not shown to a person.
 *
 * The register change left this map empty on purpose: the rules read Modern
 * Standard Arabic and Spanish now, so no rule file needs a dialect to recognise
 * anything. A file that needs one again has to say why here.
 */
const EXEMPT: Record<string, string> = {};

const BANNED = [
  'ماشي', 'هادشي', 'هادي', 'هادو', 'دابا', 'ديال', 'دياول', 'شنو',
  'علاش', 'كيفاش', 'بزاف', 'خايب', 'مزيان', 'واخا', 'كنلقاو', 'كيدير',
  'كتخدم', 'كيخدم', 'كتطلب', 'كتستعمل', 'كتلقى', 'كتستاهل',
  'تيجي', 'حنا', 'تماك', 'بصح', 'صافي', 'زعما', 'تعطيش',
  'كتحب', 'بغيت', 'خاصك', 'كيبان', 'كتبان',
];

// "هاد" and "إلا" and "غير" and "شي" are only Darija in their Darija sense, so
// they are checked as whole words with the words around them left alone: the
// test names the word it found and the line it found it on, and a human reads
// the line before changing anything.
// These are Darija only as whole words: «ملي» lives inside «العملية», «يجي»
// inside «يجيب», and «إلا» and «غير» are ordinary MSA ("except", "not"), so
// they are not on any list here.
const BANNED_WORDS = ['هاد', 'شي', 'مشي', 'ملي', 'يجي', 'وحدو', 'فين', 'نتا'];

const ARABIC = /[\u0600-\u06FF]/;

function files(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      if (entry === 'node_modules' || entry === 'dist' || entry === '.git') continue;
      files(path, out);
    } else if (/\.(ts|tsx)$/.test(entry) && !entry.endsWith('.d.ts')) {
      out.push(path);
    }
  }
  return out;
}

/** Every quoted string in the file, with the line it starts on. */
function strings(source: string): { text: string; line: number }[] {
  const found: { text: string; line: number }[] = [];
  const pattern = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source)) !== null) {
    const line = source.slice(0, match.index).split('\n').length;
    found.push({ text: match[0], line });
  }
  return found;
}

test('no Darija in any Arabic string', () => {
  const offenders: string[] = [];
  // app.ts, the api/ functions and the migrations are scanned too: the route
  // strings, the error messages a person reads and the one Arabic message a
  // database function returns were outside this guard, and the password-hook
  // message in supabase_migration_reconcile_functions.sql sat in Darija for
  // exactly that reason.
  const sqlFiles = readdirSync(ROOT).filter((name) => /^supabase_migration.*\.sql$/.test(name)).map((name) => join(ROOT, name));
  for (const path of [...files(join(ROOT, 'src')), ...files(join(ROOT, 'api')), join(ROOT, 'server.ts'), join(ROOT, 'app.ts'), join(ROOT, 'signals.ts'), ...sqlFiles]) {
    const source = readFileSync(path, 'utf8');
    for (const { text, line } of strings(source)) {
      if (!ARABIC.test(text)) continue;
      for (const word of BANNED) {
        if (text.includes(word)) {
          offenders.push(`${path.replace(ROOT, '')}:${line}  «${word}»  ${text.slice(0, 80)}`);
        }
      }
      for (const word of BANNED_WORDS) {
        if (new RegExp(`(^|[^\\u0600-\\u06FF])${word}([^\\u0600-\\u06FF]|$)`).test(text)) {
          offenders.push(`${path.replace(ROOT, '')}:${line}  «${word}»  ${text.slice(0, 80)}`);
        }
      }
      // The shared detector carries the markers this file's own list does not:
      // «اللي», the «ما …ش» shape of a negated verb, and the rest of the
      // Darija vocabulary the app's copy could reach for. Two Darija sentences
      // survived the list above (the scan-failure sentences and the academy
      // line), which is why the two lists run together.
      if (!(path.replace(ROOT, '') in EXEMPT)) {
        for (const word of darijaInText(text)) {
          offenders.push(`${path.replace(ROOT, '')}:${line}  «${word}»  ${text.slice(0, 80)}`);
        }
      }
    }
  }
  const unique = [...new Set(offenders)];
  assert.deepEqual(unique, [], `Darija found in ${unique.length} string(s):\n${unique.join('\n')}`);
});
