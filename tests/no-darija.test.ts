// ---------------------------------------------------------------------------
// The app's Arabic is Modern Standard Arabic. Darija lives in the chat with
// its maker, never on a screen.
//
// This test reads every file that can put Arabic in front of a person — the
// screens under src/, the server and the API, and the worker — takes the Arabic
// text out of it (a string, a template, or JSX text), and fails on a Darija
// word. It is not a list of the files someone remembered to check: a new file
// with a Darija label fails the moment it is added, which is the point.
//
// It also guards the guard. A word list that has quietly stopped matching, or a
// tokeniser that keeps the punctuation glued to the word, would pass over every
// string and report nothing; the control tests below feed it known Darija and
// known Fusha so a broken detector fails instead of smiling.
//
// Files whose job is to *match* what a scammer typed are exempt, and each one
// says why. They must contain Darija, or they cannot recognise a Darija scam.
// ---------------------------------------------------------------------------

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { darijaInText } from './darija.js';

const CWD = process.cwd();

/** Directories that can reach a person, and the extensions that carry copy. */
const ROOTS = ['src', 'api', 'worker'];
const EXTENSIONS = /\.(ts|tsx|js)$/;

/** Files whose Arabic is matched against a message, not shown to a person. */
const EXEMPT: Record<string, string> = {
  'src/lib/message-check.ts':
    'The rules themselves: regular expressions for the words a Moroccan scam uses, Darija included. Matching Darija is the job.',
  'src/lib/message-promises.ts':
    'The three promise shapes (payout receipt, profit promise, private handoff). Their cues are the phrases people forwarded, written in Darija.',
  'src/lib/scam-taxonomy.ts':
    'The scam families and the phrases that identify them. Same reason: the words have to be the ones the scammer typed.',
};

const ARABIC = /[\u0600-\u06FF\u0750-\u077F]/;

function filesUnder(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...filesUnder(full));
    else if (EXTENSIONS.test(entry.name)) out.push(full);
  }
  return out;
}

/** Every file the guard reads: the directories, plus the server at the root. */
function filesToScan(): string[] {
  const out: string[] = [];
  for (const root of ROOTS) {
    const full = path.join(CWD, root);
    if (fs.existsSync(full)) out.push(...filesUnder(full));
  }
  for (const entry of fs.readdirSync(CWD, { withFileTypes: true })) {
    if (entry.isFile() && EXTENSIONS.test(entry.name)) out.push(path.join(CWD, entry.name));
  }
  return out;
}

interface Found {
  file: string;
  line: number;
  words: string[];
  text: string;
}

/** Every Arabic string, template or JSX text in a file. */
function arabicTexts(file: string, source: string): Array<{ line: number; text: string }> {
  const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, kind);
  const found: Array<{ line: number; text: string }> = [];
  const push = (node: ts.Node, text: string) => {
    if (!ARABIC.test(text)) return;
    const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
    found.push({ line: line + 1, text });
  };
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) push(node, node.text);
    else if (ts.isTemplateExpression(node)) {
      push(node, node.head.text);
      for (const span of node.templateSpans) push(span, span.literal.text);
    } else if (ts.isJsxText(node)) push(node, node.getText());
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}

/** Every Arabic string in the tree, with its file and line. */
function scan(): { strings: number; files: number; hits: Found[] } {
  const hits: Found[] = [];
  let strings = 0;
  let files = 0;
  for (const file of filesToScan()) {
    const relative = path.relative(CWD, file).split(path.sep).join('/');
    if (EXEMPT[relative]) continue;
    const source = fs.readFileSync(file, 'utf8');
    if (!ARABIC.test(source)) continue;
    files += 1;
    for (const { line, text } of arabicTexts(file, source)) {
      strings += 1;
      const words = darijaInText(text);
      if (words.length > 0) hits.push({ file: relative, line, words, text: text.replace(/\s+/g, ' ').slice(0, 120) });
    }
  }
  return { strings, files, hits };
}

test('no Darija in any Arabic the app shows', () => {
  const { hits, strings } = scan();
  const report = hits.map((hit) => `${hit.file}:${hit.line} [${hit.words.join(', ')}] ${hit.text}`).join('\n');
  // The count is in the message on purpose: a guard that passes over an empty
  // set passes for the wrong reason, and this makes that visible in the output.
  assert.ok(strings > 500, `only ${strings} Arabic strings were found; the scan is not reaching the copy`);
  assert.equal(hits.length, 0, `Darija found in the app's Arabic (${strings} strings scanned):\n${report}`);
});

test('every exemption names a file that exists', () => {
  for (const relative of Object.keys(EXEMPT)) {
    assert.ok(fs.existsSync(path.join(CWD, relative)), `${relative} is exempt but missing; drop the exemption`);
  }
});

// ---------------------------------------------------------------------------
// The controls. These are the tests that make the one above worth having.
// ---------------------------------------------------------------------------

test('a Darija word followed by Arabic punctuation is still found', () => {
  // The bug this pins: ؟ ، ؛ ٪ are inside \u0600-\u06FF, so a split on that
  // range kept the mark glued to the word and the word was never matched.
  const cases: Array<[string, string]> = [
    ['بغيتي؟', 'بغيتي'],
    ['ديال؟', 'ديال'],
    ['واش هاد الرابط صحيح؟', 'واش'],
    ['شكون هادا؟', 'شكون'],
    ['ديال، ولا شي حاجة أخرى', 'ديال'],
    ['واش نتا متأكد؛', 'نتا'],
  ];
  for (const [text, word] of cases) {
    assert.ok(darijaInText(text).includes(word), `${text} should have flagged ${word}, got [${darijaInText(text).join(', ')}]`);
  }
});

test('the detector finds known Darija sentences', () => {
  const sentences = [
    'واش هاد الرابط صحيح؟',
    'شنو صار؟',
    'شكون هادا؟',
    'منين جاي هاد الرابط؟',
    'قداش من واحد وقع ليه هادشي',
    'تا هو ما كيخدمش',
    'ديك الرسالة ماشي ديالي',
    'ما لقيناش شي حاجة',
    'خاصنا نعرفو واش الرابط صحيح',
    'بغيتي تعاود المحاولة؟',
    'غير هادشي اللي عندي',
    'هاد الحساب ماشي ديالك',
    'عاود منين تكون واجد',
    'بزاف ديال الناس كيخدمو بيه',
  ];
  for (const sentence of sentences) {
    assert.ok(darijaInText(sentence).length > 0, `the detector missed: ${sentence}`);
  }
});

test('the detector leaves standard Arabic alone', () => {
  const sentences = [
    'لم نجد أي علامة خطر معروفة.',
    'هذا الرابط يبدو آمناً، ولكن ابق حذراً.',
    'غير مسموح بإرسال رمز التحقق لأي شخص.',
    'هذه نعمة وبركة من الله.',
    'تحقق من الرابط قبل أن تفتحه.',
    'أعد المحاولة بعد قليل.',
    'لا يوجد مثال بعد. أجب تحت نتيجة.',
    'تم إيقاف حسابك مؤقتاً، أكمل التحقق من هنا.',
    'الرسالة وصلت كما هي.',
    'شارك الحماية مع عائلتك.',
    'خصوصيتك مهمة عندنا، ولا نحتفظ بالنص.',
  ];
  for (const sentence of sentences) {
    assert.deepEqual(darijaInText(sentence), [], `honest Fusha was flagged: ${sentence}`);
  }
});
