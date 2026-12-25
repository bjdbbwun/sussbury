// ---------------------------------------------------------------------------
// Reading a picture of a message, on the server.
//
// The reading runs in the function, not in the browser: the same tesseract build
// that read the test screenshots at 82 and 94 confidence. The picture exists in
// memory for the length of the request and is never written to disk, never
// logged and never stored.
//
// Two models, one reading: the Arabic one reads the words and the Latin one
// reads the link, and the two are merged. The Arabic model alone turns a bank
// link into stray characters; the Latin model alone has no Arabic in it at all.
// ---------------------------------------------------------------------------

import path from 'node:path';
import { fixPlusPlacement } from './ocr-digits.js';

export const ARABIC_MODEL = 'ara';
export const LATIN_MODEL = 'fra+eng';
/** A reading this confident does not need the other model tried. */
export const GOOD_ENOUGH = 70;

/**
 * How far ahead the Latin reading has to be before the Arabic one is treated as
 * a misread. Measured: an Arabic message reads 82 against 48, a French one 45
 * against 94, a Latin parcel message 42 against 95. Twenty points separates the
 * misreads from the readings.
 */
export const LATIN_WINS_BY = 20;

export interface ReadResult {
  text: string;
  model: string;
  confidence: number;
}

/** Where the language files are, in the function and in a local test run. */
export function tessdataDir(): string {
  const candidates = [
    path.join(process.cwd(), 'api', 'ocr', 'tessdata'),
    path.join(process.cwd(), 'tessdata'),
  ];
  return candidates[0];
}

/** The text, cleaned the way a person would write it. */
export function cleanOcrText(raw: string | null | undefined): string {
  const lines = fixPlusPlacement(raw ?? '')
    .split(/\r?\n/)
    .map((line) => line.replace(/[ \t\u00a0]+/g, ' ').trim())
    .filter((line, index, all) => line !== '' || (index > 0 && all[index - 1] !== ''));
  return lines.join('\n').trim();
}

/** A picture of a wall has a few letters in it; a message has a sentence. */
export function looksLikeAMessage(text: string): boolean {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return words.length >= 3 && text.trim().length >= 12;
}

export function betterReading(arabic: ReadResult, latin: ReadResult | null): ReadResult {
  const arabicText = cleanOcrText(arabic.text);
  if (!latin) return { ...arabic, text: arabicText };
  const latinText = cleanOcrText(latin.text);
  const words = (value: string) => value.split(/\s+/).filter(Boolean).length;
  // A reading with no words is no reading, whatever its confidence says.
  if (words(arabicText) < 2) return { ...latin, text: latinText };
  if (words(latinText) < 2) return { ...arabic, text: arabicText };
  return latin.confidence > arabic.confidence
    ? { ...latin, text: latinText }
    : { ...arabic, text: arabicText };
}

/**
 * The workers, kept alive between requests on the same instance.
 *
 * Building a worker loads the engine and the language data, and that was paid on
 * every single picture: a read of a 1200-pixel photo measured 8.1 seconds, most
 * of it spent starting up rather than reading. The worker is kept for a few
 * minutes and reused; a worker that throws is dropped so the next request builds
 * a fresh one instead of failing on a dead engine.
 */
const WORKER_TTL_MS = 5 * 60 * 1000;
interface KeptWorker {
  recognize: (image: Buffer) => Promise<{ data?: { text?: string; confidence?: number } }>;
  terminate: () => Promise<unknown>;
}
const workers = new Map<string, { worker: KeptWorker; at: number }>();

async function workerFor(model: string): Promise<KeptWorker> {
  const cached = workers.get(model);
  if (cached && Date.now() - cached.at < WORKER_TTL_MS) return cached.worker;
  if (cached) {
    await cached.worker.terminate().catch(() => undefined);
    workers.delete(model);
  }
  const { createWorker } = await import('tesseract.js');
  const worker = (await createWorker(model, undefined, {
    langPath: tessdataDir(),
    gzip: false,
    cachePath: path.join('/tmp', 'sussbury-tessdata'),
  })) as unknown as KeptWorker;
  workers.set(model, { worker, at: Date.now() });
  return worker;
}

/**
 * Close the kept workers.
 *
 * A live worker holds a child process open, which is what keeps a function warm
 * and what keeps a test run from ever finishing. The tests close them when the
 * last read is done.
 */
export async function closeOcrWorkers(): Promise<void> {
  const kept = [...workers.values()];
  workers.clear();
  await Promise.all(kept.map((entry) => entry.worker.terminate().catch(() => undefined)));
}

/** One reading, one model. Exported so a local bench can time each pass. */
export async function readWith(model: string, image: Buffer): Promise<ReadResult> {
  const worker = await workerFor(model);
  try {
    const { data } = await worker.recognize(image);
    return { text: String(data?.text ?? ''), model, confidence: Number(data?.confidence ?? 0) };
  } catch (error) {
    // A worker that threw is not trusted again: drop it so the next read builds
    // a fresh one rather than failing on the same broken engine.
    await worker.terminate().catch(() => undefined);
    workers.delete(model);
    throw error;
  }
}

/**
 * The parts a verdict rests on: links and long numbers.
 *
 * They are Latin by nature, so the Arabic model mangles them: the Arabic reading
 * of a message turned a bank link into a run of stray characters while the Latin
 * reading of the same picture got it right. The Arabic model keeps the words,
 * the Latin model keeps the link.
 */
const LINK_OR_NUMBER =
  /(?:https?:\/\/)?(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(?:\/[^\s\u200e\u200f]*)?|\+?\d[\d\s-]{6,}\d/gi;

/** The links and long numbers in a reading, in the order they appear. */
export function linksAndNumbers(text: string): string[] {
  const found = text.match(LINK_OR_NUMBER) ?? [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of found) {
    const value = raw.trim();
    const key = value.toLowerCase().replace(/[\s\u200e\u200f]/g, '');
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(value);
  }
  return out;
}

/**
 * A line the Arabic model mangled.
 *
 * Reading Latin text with the Arabic model leaves a line that carries Arabic
 * letters with Latin letters or ASCII punctuation wedged inside a word: the
 * fingerprint of a misread, and never a line a person wrote. Two shapes count,
 * and only these two:
 *
 *   - Arabic letters next to Latin letters, with no Latin word of four letters
 *     or more in the line («لاع a bc ةما»), and
 *   - an Arabic word with ASCII punctuation inside it («مأوها-عاباعع», «//:م»).
 *
 * Everything else is kept. A brand written in Latin inside an Arabic sentence
 * («CIH Bank: تم رصد») is a line a Moroccan message really carries, and a full
 * stop at the end of a word is a full stop, not a misread.
 */
const ARABIC_LETTER = /[\u0600-\u06FF]/;
const LATIN_LETTER = /[A-Za-z]/;
const LATIN_WORD = /[A-Za-z]{4,}/;
const ASCII_PUNCT = /[\/\\:;|@#$%^&*_=+<>~`.,\-!?'"()\[\]{}]/;

function hasInnerAsciiPunct(token: string): boolean {
  if (!ARABIC_LETTER.test(token)) return false;
  for (let index = 0; index < token.length - 1; index += 1) {
    if (ASCII_PUNCT.test(token[index])) return true;
  }
  return false;
}

export function isMangledLine(line: string): boolean {
  if (!ARABIC_LETTER.test(line)) return false;
  if (LATIN_LETTER.test(line) && !LATIN_WORD.test(line)) return true;
  return line.split(/\s+/).some(hasInnerAsciiPunct);
}

/** The Arabic reading without the lines the Arabic model invented from Latin. */
export function dropMangledLines(text: string): string {
  return text
    .split('\n')
    .filter((line) => !isMangledLine(line))
    .join('\n');
}

/**
 * One reading out of two.
 *
 * The words come from the Arabic model, which is the only one that reads Arabic.
 * Anything the Latin model read as a link or a long number and the Arabic one
 * did not is added under the words, on its own line, as plain text. Nothing is
 * dropped from the Arabic reading, and a picture with no Arabic at all still
 * comes back as the Latin reading.
 */
export function mergeReadings(arabic: ReadResult, latin: ReadResult): ReadResult {
  const arabicText = dropMangledLines(cleanOcrText(arabic.text));
  const latinText = cleanOcrText(latin.text);
  const arabicWords = arabicText.split(/\s+/).filter(Boolean).length;
  const latinWords = latinText.split(/\s+/).filter(Boolean).length;
  if (arabicWords < 2) return { ...latin, text: latinText };

  // A Latin message read by the Arabic model comes back as Arabic-looking
  // gibberish, and the merge used to keep it because the gibberish was still
  // "words": a parcel message measured 42 for the Arabic model against 95 for
  // the Latin one, and the card showed the gibberish with the link underneath.
  // When one model is this much more sure of itself, the other reading is a
  // misread and the whole reading is the confident one. The gap is wide on
  // purpose: an Arabic message reads 82 against 48 for the Latin model, so the
  // Arabic side keeps its own messages with room to spare.
  if (latinWords >= 2 && latin.confidence >= arabic.confidence + LATIN_WINS_BY) {
    return { ...latin, text: latinText };
  }

  const have = arabicText.toLowerCase().replace(/[\s\u200e\u200f]/g, '');
  const add: string[] = [];
  for (const part of linksAndNumbers(latinText)) {
    const key = part.toLowerCase().replace(/[\s\u200e\u200f]/g, '');
    if (have.includes(key)) continue;
    if (add.some((value) => value.toLowerCase().replace(/[\s\u200e\u200f]/g, '') === key)) continue;
    add.push(part);
  }
  const text = add.length ? `${arabicText}\n${add.join('\n')}` : arabicText;
  return { text, model: `${arabic.model}+${latin.model}`, confidence: arabic.confidence };
}

/**
 * Read the picture. Nothing is written anywhere: the bytes arrive as an argument
 * and are gone when this returns.
 *
 * Both models read every picture, at the same time. The Arabic one reads the
 * words and the Latin one reads the link, and there is no way to know whether a
 * picture holds a link before reading it, so neither pass can be skipped. Side by
 * side the wait is the slower of the two instead of the sum of both.
 */
export async function readImageText(image: Buffer): Promise<ReadResult> {
  const [arabic, latin] = await Promise.allSettled([
    readWith(ARABIC_MODEL, image),
    readWith(LATIN_MODEL, image),
  ]);
  // A model that falls over must not take the other reading with it: the words
  // are worth more than the link, and the link is worth more than nothing.
  if (arabic.status === 'fulfilled' && latin.status === 'fulfilled') {
    return mergeReadings(arabic.value, latin.value);
  }
  if (arabic.status === 'fulfilled') return { ...arabic.value, text: cleanOcrText(arabic.value.text) };
  if (latin.status === 'fulfilled') return { ...latin.value, text: cleanOcrText(latin.value.text) };
  throw arabic.reason ?? latin.reason ?? new Error('OCR_FAILED');
}
