// ---------------------------------------------------------------------------
// POST /api/read-image
//
// The picture is posted here as raw bytes, read once, and the text goes back.
// Nothing is written: no file on disk, no log line with the content, no row in
// the database. The bytes live in memory for the length of the request.
//
// It is its own function on purpose: the reader carries tesseract and the
// language files, and the rest of the app should not pay for them.
// ---------------------------------------------------------------------------

import { createHash, timingSafeEqual } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { looksLikeAMessage, readImageText } from '../src/lib/ocr-server.js';
import { readPictureBody } from '../src/lib/read-image-body.js';
import { isPayloadKind, sniffKind } from '../src/lib/file-identity.js';

/** Vercel's request body limit is 4.5 MB; a screenshot is far under it. */
const MAX_BYTES = 4 * 1024 * 1024;

function bearer(header: string | string[] | undefined): string | null {
  const value = Array.isArray(header) ? header[0] : header;
  const match = /^Bearer\s+(.+)$/i.exec(value ?? '');
  return match ? match[1].trim() : null;
}

async function isSignedIn(token: string | null): Promise<boolean> {
  if (!token) return false;
  const url = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY ?? process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) return false;
  try {
    const response = await fetch(`${url.replace(/\/$/, '')}/auth/v1/user`, {
      headers: { Authorization: `Bearer ${token}`, apikey: key },
    });
    return response.ok;
  } catch {
    return false;
  }
}

function secretsMatch(presented: string, secret: string): boolean {
  const given = Buffer.from(presented, 'utf8');
  const want = Buffer.from(secret, 'utf8');
  if (given.length !== want.length) return false;
  return timingSafeEqual(given, want);
}

/**
 * Reading a picture is the most expensive thing this app does: a tesseract
 * worker and two language models inside one function invocation, sixty seconds
 * of CPU at the outside. Every other API route is behind a shared counter; this
 * function is its own route, so it carries its own.
 *
 * The count lives in this instance's memory. Vercel runs several instances, so
 * this is a brake, not a wall: it stops one account from turning a loop into a
 * bill, which is the failure that costs money without anyone noticing.
 */
const READ_WINDOW_MS = 60_000;
const READ_MAX_PER_WINDOW = 8;
const readings = new Map<string, { count: number; resetAt: number }>();

function takeReading(token: string): { allowed: boolean; retryAfter: number } {
  const key = createHash('sha256').update(token).digest('hex').slice(0, 32);
  const at = Date.now();
  const entry = readings.get(key);
  if (!entry || entry.resetAt <= at) {
    readings.set(key, { count: 1, resetAt: at + READ_WINDOW_MS });
    if (readings.size > 5000) for (const [k, v] of readings) if (v.resetAt <= at) readings.delete(k);
    return { allowed: true, retryAfter: 0 };
  }
  entry.count += 1;
  if (entry.count > READ_MAX_PER_WINDOW) {
    return { allowed: false, retryAfter: Math.ceil((entry.resetAt - at) / 1000) };
  }
  return { allowed: true, retryAfter: 0 };
}

/**
 * Read the picture off the wire, and give up when the wire stops.
 *
 * A phone on a weak link uploads the header and then stalls: the bytes stop
 * coming and nothing ever ends the request. Without this guard the function sat
 * there until the platform killed it, and the person waited over a minute and a
 * half for a page that never explained itself (measured 23 Dec 2026: no answer
 * in 95 seconds). Twenty seconds of silence is a dead upload, not a slow one.
 */
export function readBody(req: VercelRequest, idleMs = 20_000): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let idle: ReturnType<typeof setTimeout> | undefined;
    const done = (error: Error | null) => {
      if (idle) clearTimeout(idle);
      if (error) {
        req.destroy();
        reject(error);
        return;
      }
      resolve(Buffer.concat(chunks));
    };
    const touch = () => {
      if (idle) clearTimeout(idle);
      idle = setTimeout(() => done(new Error('stalled')), idleMs);
    };
    touch();
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BYTES) {
        done(new Error('too-large'));
        return;
      }
      chunks.push(chunk);
      touch();
    });
    req.on('end', () => done(null));
    req.on('error', (error: Error) => done(error));
  });
}

/**
 * A promise that gives up after `ms`, so the answer is always this function's
 * own JSON and never a platform timeout page the client cannot read.
 */
export function withDeadline<T>(work: Promise<T>, ms: number, onLate: () => T): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve(onLate());
    }, ms);
    work.then(
      (value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

// A probe that answers what the function can see, without reading anything: the
// language files, the worker script, the wasm core. It exists because a reader
// that cannot find its files fails silently and looks like a slow request.
async function probe() {
  const fs = await import('node:fs');
  const { createRequire } = await import('node:module');
  const require = createRequire(import.meta.url);
  const seen: Record<string, unknown> = { cwd: process.cwd() };
  try {
    const dir = (await import('../src/lib/ocr-server.js')).tessdataDir();
    seen.tessdataDir = dir;
    seen.tessdata = fs.readdirSync(dir);
  } catch (error) {
    seen.tessdataError = error instanceof Error ? error.message : String(error);
  }
  for (const name of ['tesseract.js', 'tesseract.js-core']) {
    try {
      seen[name] = require.resolve(name);
    } catch (error) {
      seen[name] = `unresolved: ${error instanceof Error ? error.message : String(error)}`;
    }
  }
  try {
    seen.workerScript = require.resolve('tesseract.js/src/worker-script/node/index.js');
  } catch (error) {
    seen.workerScript = `unresolved: ${error instanceof Error ? error.message : String(error)}`;
  }
  return seen;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, message: 'POST only.' });
  }
  // The probe answers with this server's own paths and where its modules
  // resolved. That is a deployment diagnostic, not something an account needs:
  // it used to be open to every signed-in user, so it now answers only to the
  // cron secret and says "not found" to anyone else.
  if (req.query?.probe !== undefined) {
    const secret = (process.env.CRON_SECRET ?? process.env.INGEST_SECRET ?? '').trim();
    const presented = bearer(req.headers.authorization);
    if (!secret || !presented || !secretsMatch(presented, secret)) {
      return res.status(404).json({ success: false, message: 'Not found.' });
    }
    return res.status(200).json({ success: true, probe: await probe() });
  }

  const token = bearer(req.headers.authorization);
  if (!(await isSignedIn(token))) {
    return res.status(401).json({ success: false, message: 'Sign in to read a picture.' });
  }

  const budget = takeReading(String(token));
  if (!budget.allowed) {
    res.setHeader('Retry-After', String(budget.retryAfter));
    return res.status(429).json({ success: false, message: 'Too many pictures in a row. Try again in a minute.' });
  }

  let image: Buffer;
  try {
    image = await readBody(req);
  } catch (error) {
    const reason = error instanceof Error ? error.message : '';
    if (reason === 'too-large') {
      return res.status(413).json({ success: false, message: 'That picture is too large (maximum 4 MB).' });
    }
    // The upload died on the way: say so, and say it in a way the phone can act
    // on, instead of waiting for a platform timeout that answers nothing.
    if (reason === 'stalled') {
      return res.status(408).json({ success: false, message: 'The picture stopped arriving. Send it again.' });
    }
    return res.status(400).json({ success: false, message: 'The picture could not be read.' });
  }
  if (image.length < 32) {
    return res.status(400).json({ success: false, message: 'That is not a picture.' });
  }

  // A form around the picture is not the picture. The bytes inside it are, and
  // they are taken out here so a client that posts a form field still gets a
  // reading instead of a failure that looks like a broken reader.
  const carried = readPictureBody(image, req.headers['content-type']);
  if (!carried.ok) {
    return res.status(400).json({ success: false, message: 'The form carried no picture. Send the picture itself.' });
  }
  image = Buffer.from(carried.picture);

  // A program or a container is never going to read as a picture, and handing
  // it to the reader would spend the request to end in the same place.
  const kind = sniffKind(image);
  if (isPayloadKind(kind)) {
    return res.status(415).json({ success: false, message: 'That is not a picture. Do not open it; send an image.' });
  }

  // The reader has its own clock. A cold instance loads the engine and two
  // language models before it reads a single letter, and the platform's own
  // timeout would answer with a page this app cannot parse. Forty-five seconds
  // is far past a cold read (a warm one measures about four) and well inside
  // the function's own limit.
  let reading: Awaited<ReturnType<typeof readImageText>> | null = null;
  try {
    reading = await withDeadline(readImageText(image), 45_000, () => null);
  } catch (error) {
    // The reason, never the picture and never its content.
    console.error('[Sussbury Read Image]:', error instanceof Error ? error.message : String(error));
    return res.status(502).json({ success: false, message: 'The text could not be read from this picture.' });
  }
  if (!reading) {
    console.error('[Sussbury Read Image]: the reading took longer than 45 seconds');
    return res.status(504).json({ success: false, message: 'The reading took too long. Try again.' });
  }
  return res.status(200).json({
    success: true,
    text: reading.text,
    model: reading.model,
    confidence: reading.confidence,
    usable: looksLikeAMessage(reading.text),
  });
}
