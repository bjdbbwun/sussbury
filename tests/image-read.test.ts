import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanOcrText, looksLikeAMessage, qrToUrl } from '../src/lib/image-read.ts';
import { betterReading, closeOcrWorkers, readImageText } from '../src/lib/ocr-server.ts';
import { checkMessage } from '../src/lib/message-check.ts';

// The picture layer decides nothing: it reads, and hands the reading to the
// message path or the link path. What is tested here is the reading (what counts
// as a QR URL, what a read text looks like) and that a reading of an ordinary
// message does not come back dangerous.

test('a QR code becomes a URL only when it carries one', () => {
  assert.equal(qrToUrl('https://sussbury.vercel.app/'), 'https://sussbury.vercel.app/');
  assert.equal(qrToUrl('http://amana.ma/pay?id=4'), 'http://amana.ma/pay?id=4');
  assert.equal(qrToUrl('amana-livraison.help/pay'), 'https://amana-livraison.help/pay');
  assert.equal(qrToUrl('WIFI:S:Cafe;T:WPA;P:12345678;;'), null);
  assert.equal(qrToUrl('tel:+212698773138'), null);
  assert.equal(qrToUrl('mailto:a@b.com'), null);
  assert.equal(qrToUrl(''), null);
  assert.equal(qrToUrl(null), null);
  assert.equal(qrToUrl('two words'), null);
});

test('a read message looks like the message, not like the OCR', () => {
  const read = cleanOcrText('  Maman  \n\n\n  خلصت  فاتورة   الضو   هاد الشهر،  صيفطت ليك التصويرة.  \n');
  assert.equal(read, 'Maman\n\nخلصت فاتورة الضو هاد الشهر، صيفطت ليك التصويرة.');
  assert.equal(looksLikeAMessage(read), true);
  assert.equal(looksLikeAMessage('12:34'), false);
  assert.equal(looksLikeAMessage('وصل'), false);
});

test('a normal screenshot of a normal message does not come back dangerous', () => {
  const read = cleanOcrText(
    'Maman\n12:34\nخلصت فاتورة الضو هاد الشهر، صيفطت ليك التصويرة.\n12:35 ✓✓',
  );
  const report = checkMessage(read, 'ar');
  assert.notEqual(report.verdict, 'dangerous', report.signals.map((s) => s.code).join(','));
  assert.notEqual(report.verdict, 'suspicious', report.signals.map((s) => s.code).join(','));
});

test('a scam read out of a screenshot is still dangerous', () => {
  // The reading keeps the sender line and the clock the screenshot carries, which
  // is exactly what a real read produces.
  const read = cleanOcrText(
    'CIH Bank\n12:41\nCIH Bank : Une transaction suspecte de 3 500 MAD a été détectée sur votre compte. Sécurisez votre compte immédiatement : cih-securite.com/verify',
  );
  const report = checkMessage(read, 'ar');
  assert.equal(report.verdict, 'dangerous', report.signals.map((s) => s.code).join(','));
});

test('the reading with the better confidence wins, not the one with more words', () => {
  // Measured on real screenshots: an Arabic message reads at 82 with the Arabic
  // model and 48 with the Latin one; a French message at 45 against 94.
  const arabicWins = betterReading(
    { text: 'خلصت فاتورة الضو هاد الشهر، صيفطت ليك التصويرة.', confidence: 82, model: 'ara' },
    { text: 'Spyyuaill eld chads gill sla gall', confidence: 48, model: 'fra+eng' },
  );
  assert.match(arabicWins.text, /فاتورة الضو/);

  const latinWins = betterReading(
    { text: 'ع دح ط0حماا 500 3 عه', confidence: 45, model: 'ara' },
    { text: 'CIH Bank : Une transaction suspecte a été détectée', confidence: 94, model: 'fra+eng' },
  );
  assert.match(latinWins.text, /transaction suspecte/);
});

test('a reading with no words loses whatever its confidence says', () => {
  const chosen = betterReading(
    { text: ' ', confidence: 99, model: 'ara' },
    { text: 'Un message ordinaire ici', confidence: 40, model: 'fra+eng' },
  );
  assert.equal(chosen.text, 'Un message ordinaire ici');
});

// The server reader, end to end on a real screenshot: this is the path the
// function runs, with the language files it ships with.
test('the server reader reads an Arabic screenshot', async () => {
  const { readFileSync } = await import('node:fs');
  const image = readFileSync(new URL('./fixtures/arabic-message.png', import.meta.url));
  const reading = await readImageText(image);
  // Two models, one reading: the words are the Arabic model's and the model
  // string names both, so a reading can never be mistaken for a single pass.
  assert.match(reading.model, /^ara(\+fra\+eng)?$/, `read with ${reading.model}`);
  assert.ok(reading.confidence >= 60, `confidence ${reading.confidence}`);
  assert.match(reading.text, /فاتورة الضو/, reading.text);
  assert.match(reading.text, /التصويرة/, reading.text);
});

// The reader keeps its worker between requests, so the run has to close it or
// node never exits.
test('the reader is closed at the end of the run', async () => {
  await closeOcrWorkers();
});

// One retry, and only when it costs the person less than the first send.
test('a server failure retries once, with the smaller picture', async () => {
  const { readWithOneRetry, ReadError } = await import('../src/lib/image-read.ts');
  const sent: number[] = [];
  const big = new Blob([new Uint8Array(400_000)], { type: 'image/jpeg' });
  const small = new Blob([new Uint8Array(120_000)], { type: 'image/jpeg' });
  const reading = await readWithOneRetry(
    big,
    async (blob) => {
      sent.push(blob.size);
      if (sent.length === 1) throw new ReadError('server', 'the reader failed');
      return { text: 'رسالة', usable: true };
    },
    async () => small,
  );
  assert.equal(reading.text, 'رسالة');
  assert.deepEqual(sent, [400_000, 120_000], 'the second send is the smaller picture');
});

test('a failure that never reached the server is not sent again', async () => {
  const { readWithOneRetry } = await import('../src/lib/image-read.ts');
  let attempts = 0;
  const big = new Blob([new Uint8Array(400_000)], { type: 'image/jpeg' });
  await assert.rejects(
    readWithOneRetry(
      big,
      async () => {
        attempts += 1;
        throw new TypeError('Failed to fetch');
      },
      async () => new Blob([new Uint8Array(1)], { type: 'image/jpeg' }),
    ),
    /Failed to fetch/,
  );
  assert.equal(attempts, 1, 'the bytes are not sent twice on a dead link');
});

test('a picture that cannot be shrunk is not retried either', async () => {
  const { readWithOneRetry, ReadError } = await import('../src/lib/image-read.ts');
  let attempts = 0;
  const big = new Blob([new Uint8Array(400_000)], { type: 'image/jpeg' });
  await assert.rejects(
    readWithOneRetry(
      big,
      async () => {
        attempts += 1;
        throw new ReadError('server', 'the reader failed');
      },
      async () => null,
    ),
  );
  assert.equal(attempts, 1);
});
