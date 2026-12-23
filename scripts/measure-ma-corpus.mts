import { readFileSync } from 'node:fs';
import { checkMessage } from '/workspace/sussbury/src/lib/message-check.ts';
const corpus = JSON.parse(readFileSync('/workspace/sussbury/tests/fixtures/ma-scam-corpus.json', 'utf8')) as { items: Array<{ id: string; text: string; lang: string; theme: string; brand: string }> };
let flagged = 0, dangerous = 0;
for (const item of corpus.items) {
  const r = checkMessage(item.text, item.lang);
  const codes = r.signals.map((s) => s.code).join(',');
  if (r.verdict !== 'clean' && r.verdict !== 'unknown') flagged += 1;
  if (r.verdict === 'dangerous') dangerous += 1;
  console.log(`${item.id} ${item.lang} ${item.theme.padEnd(6)} ${item.brand.padEnd(18)} -> ${r.verdict.padEnd(10)} ${codes}`);
}
console.log(`\nflagged ${flagged}/${corpus.items.length} | dangerous ${dangerous}/${corpus.items.length}`);
