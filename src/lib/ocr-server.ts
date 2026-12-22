// ---------------------------------------------------------------------------
// Reading a picture of a message, on the server.
//
// The reading runs in the function, not in the browser: the same tesseract build
// that read the test screenshots at 82 and 94 confidence. The picture exists in
// memory for the length of the request and is never written to disk, never
// logged and never stored.
//
// Two models, one decision: the Arabic one reads first, and a low-confidence
// reading is put against the Latin one. Measured on real screenshots, the two
// models differ by 30 to 50 points on the same picture, so the comparison is the
// whole rule.
// ---------------------------------------------------------------------------

import path from 'node:path';
import { fixPlusPlacement } from './ocr-digits.js';

export const ARABIC_MODEL = 'ara';
export const LATIN_MODEL = 'fra+eng';
/** A reading this confident does not need the other model tried. */
export const GOOD_ENOUGH = 70;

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

async function readWith(model: string, image: Buffer): Promise<ReadResult> {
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
 * Read the picture. Nothing is written anywhere: the bytes arrive as an argument
 * and are gone when this returns.
 */
export async function readImageText(image: Buffer): Promise<ReadResult> {
  const arabic = await readWith(ARABIC_MODEL, image);
  if (arabic.confidence >= GOOD_ENOUGH) return { ...arabic, text: cleanOcrText(arabic.text) };
  // If the Arabic pass came back with Arabic letters in it, the Latin model
  // cannot improve on that reading: it has no Arabic in it at all. The second
  // pass used to run anyway on every screenshot, which doubled the time a person
  // waited for a read the first pass had already got right.
  if (/[\u0600-\u06FF]/.test(arabic.text) && arabic.confidence >= 40) {
    return { ...arabic, text: cleanOcrText(arabic.text) };
  }
  const latin = await readWith(LATIN_MODEL, image);
  return betterReading(arabic, latin);
}
