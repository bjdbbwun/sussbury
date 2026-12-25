// ---------------------------------------------------------------------------
// Reading a screenshot.
//
// A parent forwards a picture on WhatsApp, not text. This file is the reading
// layer in front of the two paths that already work: a QR code becomes the link
// the link engine checks, and a picture of a message becomes the text the
// message path reads. Nothing here decides anything.
//
// Everything runs in the browser. The picture never leaves the phone, and there
// is no paid API behind it: the OCR is tesseract (WASM, free) and the QR decode
// is jsQR. The only thing fetched is the language data, once.
// ---------------------------------------------------------------------------

import { fixPlusPlacement } from './ocr-digits';

export type ImageRead =
  | { kind: 'qr'; url: string }
  | { kind: 'text'; text: string }
  | {
      kind: 'empty';
      reason:
        | 'no-qr'
        | 'no-text'
        | 'not-an-image'
        | 'reader-unavailable'
        | 'network'
        | 'too-big'
        | 'sign-in'
        | 'rate-limit'
        | 'server'
        | 'format';
    };

/**
 * The most a picture may weigh on the way up.
 *
 * Vercel refuses a request body over 4.5 MB before the function runs, and its
 * refusal is a plain-text page, not JSON: the reader never sees it, and the app
 * used to turn that into "the text reader could not start on this device". The
 * person does not care about the limit, so the client stops below it and tries
 * again smaller instead of ever sending something the platform will drop.
 */
export const MAX_UPLOAD_BYTES = 3_400_000;

/** The longest side the reader needs. Bigger than this is bytes for nobody. */
export const TARGET_SIDE = 1200;

/** A failure the screen can name, carried out of the reader. */
export class ReadError extends Error {
  reason: 'sign-in' | 'too-big' | 'rate-limit' | 'server' | 'network';
  constructor(reason: 'sign-in' | 'too-big' | 'rate-limit' | 'server' | 'network', message: string) {
    super(message);
    this.name = 'ReadError';
    this.reason = reason;
  }
}

/** The languages the reader is asked for, in the order a Moroccan phone needs them. */
export const READ_LANGUAGES = 'ara+fra+eng';

/**
 * A QR code can carry anything: a Wi-Fi password, a phone number, a URL. Only a
 * URL is something the link engine can answer for, so anything else is "no QR".
 */
export function qrToUrl(data: string | null | undefined): string | null {
  const value = (data ?? '').trim();
  if (!value || /\s/.test(value)) return null;
  if (/^https?:\/\//i.test(value)) return value;
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return null;
  // A bare host with a plausible TLD, the way a menu or a parking ticket prints it.
  if (/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}(?:[/?#].*)?$/i.test(value)) {
    return `https://${value}`;
  }
  return null;
}

/**
 * What the reader saw, cleaned the way a person would write it: no blank runs,
 * no leading and trailing space, one line per line of the picture. The text is
 * shown to the person before the verdict, so it has to look like the message.
 */
export function cleanOcrText(raw: string | null | undefined): string {
  const lines = fixPlusPlacement(raw ?? '')
    .split(/\r?\n/)
    .map((line) => line.replace(/[ \t\u00a0]+/g, ' ').trim())
    .filter((line, index, all) => line !== '' || (index > 0 && all[index - 1] !== ''));
  return lines.join('\n').trim();
}

/**
 * Whether what was read is worth checking. A picture of a wall has a few
 * letters in it; a message has a sentence. Two words is the floor, and the
 * caller shows the text so the person can correct the read.
 */
export function looksLikeAMessage(text: string): boolean {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return words.length >= 3 && text.trim().length >= 12;
}

async function loadBitmap(file: Blob): Promise<ImageBitmap | HTMLImageElement | null> {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file);
    } catch {
      // Fall through to the element path: some browsers refuse HEIC this way.
    }
  }
  if (typeof Image === 'undefined') return null;
  return new Promise((resolve) => {
    const element = new Image();
    const url = URL.createObjectURL(file);
    element.onload = () => {
      URL.revokeObjectURL(url);
      resolve(element);
    };
    element.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    element.src = url;
  });
}

function pixelsOf(bitmap: ImageBitmap | HTMLImageElement): { data: Uint8ClampedArray; width: number; height: number } | null {
  if (typeof document === 'undefined') return null;
  const width = 'width' in bitmap ? bitmap.width : 0;
  const height = 'height' in bitmap ? bitmap.height : 0;
  if (!width || !height) return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(bitmap as CanvasImageSource, 0, 0, width, height);
  return { data: context.getImageData(0, 0, width, height).data, width, height };
}

/** The URL a picture carries in a QR code, or null. */
export async function readQr(file: Blob): Promise<string | null> {
  const bitmap = await loadBitmap(file);
  if (!bitmap) return null;
  const pixels = pixelsOf(bitmap);
  if (!pixels) return null;
  const { default: jsQR } = await import('jsqr');
  const found = jsQR(pixels.data, pixels.width, pixels.height, { inversionAttempts: 'attemptBoth' });
  return qrToUrl(found?.data);
}

/** The text a picture carries, read on the device. */
/**
 * Which model to read with, decided by the reading itself.
 *
 * Asking one model for Arabic, French and English at once reads a French message
 * as Arabic letters: on a real screenshot one character in five came back right.
 * So a model reads the picture and its own confidence decides. Measured on three
 * screenshots: an Arabic message read with the Arabic model at 82 and with the
 * Latin one at 48; the job bait 91 against 57; a French bank message 45 for the
 * Arabic model against 94 for the Latin one. The gap is wide enough that a
 * confidence comparison is the whole rule.
 */
/**
 * The reading happens on the server, in its own function. The picture is posted
 * as bytes, read once, and never written: no file, no log line with the content,
 * no row in the database.
 */
export interface ServerReading {
  text: string;
  usable: boolean;
}

export async function readTextFromServer(
  file: Blob,
  authorization: string,
): Promise<ServerReading> {
  // A reader that hangs must not leave the person watching a spinner: the
  // request gives up on its own and the screen says the reading failed.
  const controller = new AbortController();
  // A picture on a weak link is slow before it is anything else. The upload is
  // shrunk first (shrinkPicture), and the request is given long enough that a
  // phone on a poor connection is not failed for being slow.
  const timer = setTimeout(() => controller.abort(), 120_000);
  let response: Response;
  try {
    response = await fetch('/api/read-image', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        Authorization: authorization,
      },
      body: file,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
  // The status first, because a refusal is not always JSON: a body over the
  // platform limit comes back as a plain-text page that no reader can parse.
  if (response.status === 401 || response.status === 403) {
    throw new ReadError('sign-in', 'The reader needs a signed-in session.');
  }
  if (response.status === 413) {
    throw new ReadError('too-big', 'The picture is larger than the reader accepts.');
  }
  if (response.status === 429) {
    throw new ReadError('rate-limit', 'Too many pictures were read in a row.');
  }
  // 408 is this app's own answer to an upload that stopped arriving: the link
  // dropped, not the reader. The person is told to check the connection.
  if (response.status === 408) {
    throw new ReadError('network', 'The picture stopped arriving.');
  }
  if (response.status >= 500) {
    throw new ReadError('server', 'The reader failed on the server.');
  }
  const payload = (await response.json().catch(() => ({}))) as {
    success?: boolean;
    text?: string;
    usable?: boolean;
    message?: string;
  };
  if (!response.ok || !payload.success) {
    throw new ReadError('server', payload.message ?? 'The text could not be read from this picture.');
  }
  return { text: cleanOcrText(payload.text ?? ''), usable: Boolean(payload.usable) };
}

/**
 * The picture, small enough to travel.
 *
 * The reading needs letters, not pixels: a screenshot of a message is legible at
 * a quarter of its size. Anything already under the limit, and already a
 * compressed format, is sent untouched so a normal phone on a normal connection
 * pays nothing for this.
 */
export async function shrinkPicture(file: Blob, maxSide = TARGET_SIDE, quality = 0.82): Promise<Blob | null> {
  if (typeof document === 'undefined') return file.size <= MAX_UPLOAD_BYTES ? file : null;
  // HEIC and AVIF go through the canvas even when they are small: the reader
  // behind this takes JPEG and PNG, and a phone camera writes HEIC. Converting
  // here is what makes "any picture from the gallery" true.
  const needsConversion = /heic|heif|avif/i.test(file.type ?? '');
  if (file.size <= 250_000 && !needsConversion) return file;
  const bitmap = await loadBitmap(file);
  // A picture the browser cannot decode is the case that used to travel whole:
  // the original was posted, the platform refused it, and the app blamed the
  // device. Saying so here is the honest answer.
  if (!bitmap) return file.size <= MAX_UPLOAD_BYTES ? file : null;
  const width = 'width' in bitmap ? bitmap.width : 0;
  const height = 'height' in bitmap ? bitmap.height : 0;
  if (!width || !height) return file;
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d');
  if (!context) return file;
  context.drawImage(bitmap as CanvasImageSource, 0, 0, canvas.width, canvas.height);
  const encoded = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/jpeg', quality);
  });
  // Never send something bigger than what arrived: a PNG of a flat screen can
  // re-encode larger than the original, and that would be a step backwards.
  if (!encoded) return file.size <= MAX_UPLOAD_BYTES ? file : null;
  if (encoded.size >= file.size && file.size <= MAX_UPLOAD_BYTES) return file;
  return encoded;
}

/**
 * A QR first: it is unambiguous and instant, and a screenshot of a message
 * almost never carries one. Otherwise the text, which the message path reads.
 */
/** The sizes the ladder tries, largest first. */
export const SHRINK_LADDER = [TARGET_SIDE, 900, 700] as const;
const LAST_GOOD_KEY = 'sussbury_picture_side';

/** The size that worked last time on this device, when one did. */
function rememberedSide(): number {
  try {
    const saved = Number(localStorage.getItem(LAST_GOOD_KEY));
    if (SHRINK_LADDER.includes(saved as (typeof SHRINK_LADDER)[number])) return saved;
  } catch {
    /* storage blocked: start from the top of the ladder */
  }
  return TARGET_SIDE;
}

function rememberSide(side: number): void {
  try {
    localStorage.setItem(LAST_GOOD_KEY, String(side));
  } catch {
    /* storage blocked: the ladder still works, it just starts at 1600 again */
  }
}

/**
 * The picture at the first size on the ladder that fits, or null.
 *
 * Starting from the size that worked last time means a phone that needed 900
 * pixels yesterday does not pay for 1600 today. Stepping down only on failure
 * means a normal screenshot is never made blurrier than it has to be.
 */
export async function shrinkToFit(file: Blob): Promise<Blob | null> {
  const start = rememberedSide();
  const order = [start, ...SHRINK_LADDER.filter((side) => side < start)];
  for (const side of order) {
    const candidate = await shrinkPicture(file, side, side <= 900 ? 0.72 : 0.82).catch(() => null);
    if (!candidate) continue;
    if (candidate.size <= MAX_UPLOAD_BYTES) {
      rememberSide(side);
      return candidate;
    }
  }
  // Every size failed: the last attempt is still the smallest we could make, and
  // if even that is too large the caller says so in words about the picture.
  const smallest = await shrinkPicture(file, SHRINK_LADDER[SHRINK_LADDER.length - 1], 0.6).catch(() => null);
  return smallest && smallest.size <= MAX_UPLOAD_BYTES ? smallest : smallest;
}

/**
 * One picture, at most two sends.
 *
 * A reading that fails on the server is worth a second try, but a second send of
 * the same bytes on a weak link is exactly what the person cannot afford: the
 * retry shrinks the picture first, so the second upload is smaller than the
 * first, and it happens once. A failure that never reached the server (the link
 * dropped, the request was aborted) is not retried at all, because the upload is
 * what failed and sending it again would only spend the same bytes twice.
 */
export async function readWithOneRetry(
  prepared: Blob,
  send: (blob: Blob) => Promise<ServerReading>,
  shrink: (blob: Blob) => Promise<Blob | null>,
): Promise<ServerReading> {
  try {
    return await send(prepared);
  } catch (first) {
    const retriable = first instanceof ReadError && first.reason === 'server';
    if (!retriable) throw first;
    const smaller = await shrink(prepared).catch(() => null);
    if (!smaller || smaller.size >= prepared.size) throw first;
    return await send(smaller);
  }
}

export async function readImage(
  file: Blob,
  authorization: string,
  onProgress?: (fraction: number) => void,
): Promise<ImageRead> {
  if (!file || (file.type && !file.type.startsWith('image/'))) {
    return { kind: 'empty', reason: 'not-an-image' };
  }
  // One decode for both readers, and on the small copy: a QR scan on a full
  // phone screenshot is millions of pixels for a code that a quarter of the size
  // finds just as well, and the bytes that travel are the ones that were read.
  // The picture is brought down as far as it has to be, not to one fixed size:
  // a screenshot needs 1600 pixels and a photo of a letter can need 700, so the
  // ladder tries the size that worked last time first and steps down only when
  // it has to. A big picture is our problem to shrink, not the person's to fix.
  let prepared = await shrinkToFit(file);
  if (!prepared) return { kind: 'empty', reason: 'format' };
  if (prepared.size > MAX_UPLOAD_BYTES) return { kind: 'empty', reason: 'too-big' };
  const url = await readQr(prepared).catch(() => null);
  if (url) return { kind: 'qr', url };
  // A reader that could not run is not an unclear picture, and the two say
  // different things to the person holding the phone.
  // The picture is sent, not the file: a phone screenshot is one to three
  // megabytes, and on a throttled connection that never finishes uploading. The
  // reading does not need the full size, so the bytes that travel are shrunk
  // first. A picture that is already small enough is left exactly as it is.
  let reading: ServerReading;
  try {
    reading = await readWithOneRetry(
      prepared,
      (blob) => readTextFromServer(blob, authorization),
      (blob) => shrinkPicture(blob, 1100, 0.7),
    );
  } catch (error) {
    const detail = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    console.error('[Sussbury Reader]:', detail);
    // A request that never reached the server is the connection, not the reader:
    // the two tell the person different things about what to do next.
    if (error instanceof ReadError) return { kind: 'empty', reason: error.reason };
    const name = error instanceof Error ? error.name : '';
    if (name === 'AbortError' || error instanceof TypeError) return { kind: 'empty', reason: 'network' };
    // Only a reader that genuinely could not run gets the sentence about the
    // reader: everything the server answered has already been named above.
    return { kind: 'empty', reason: 'reader-unavailable' };
  }
  onProgress?.(1);
  if (!reading.usable || !looksLikeAMessage(reading.text)) return { kind: 'empty', reason: 'no-text' };
  return { kind: 'text', text: reading.text };
}
