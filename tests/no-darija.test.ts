// ---------------------------------------------------------------------------
// The app's Arabic is Modern Standard Arabic. Darija lives in the chat with
// its maker, never on a screen.
//
// This test reads every file under src/, takes the Arabic text out of it (a
// string, a template, or JSX text), and fails on a Darija word. It is not a
// list of the files someone remembered to check: a new file with a Darija
// label fails the moment it is added, which is the point.
//
// Two kinds of file are exempt, and each one says why below: the rule files
// whose job is to *match* what a scammer typed. Those must contain Darija, or
// they cannot recognise a Darija scam.
// ---------------------------------------------------------------------------

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { darijaInText } from './darija.js';

const ROOT = path.join(process.cwd(), 'src');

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
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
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

test('no Darija in any Arabic the app shows', () => {
  const hits: Found[] = [];
  for (const file of filesUnder(ROOT)) {
    const relative = path.relative(process.cwd(), file).split(path.sep).join('/');
    if (EXEMPT[relative]) continue;
    const source = fs.readFileSync(file, 'utf8');
    if (!ARABIC.test(source)) continue;
    for (const { line, text } of arabicTexts(file, source)) {
      const words = darijaInText(text);
      if (words.length > 0) hits.push({ file: relative, line, words, text: text.replace(/\s+/g, ' ').slice(0, 120) });
    }
  }
  const report = hits.map((hit) => `${hit.file}:${hit.line} [${hit.words.join(', ')}] ${hit.text}`).join('\n');
  assert.equal(hits.length, 0, `Darija found in the app's Arabic:\n${report}`);
});

test('every exemption names a file that exists', () => {
  for (const relative of Object.keys(EXEMPT)) {
    assert.ok(fs.existsSync(path.join(process.cwd(), relative)), `${relative} is exempt but missing; drop the exemption`);
  }
});
