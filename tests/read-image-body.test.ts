import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { isMultipart, pictureFromMultipart, readPictureBody } from '../src/lib/read-image-body.ts';
import { isPayloadKind, isPictureKind, sniffKind } from '../src/lib/file-identity.ts';

// The failure this covers: the app posted the picture as a form field, the
// reader handed the form envelope to tesseract, and every picture answered
// "the text could not be read". The bytes have to arrive as the picture, and a
// form around them has to be opened rather than read.

const png = readFileSync(new URL('./fixtures/arabic-message.png', import.meta.url));

function formAround(bytes: Buffer, boundary: string): Buffer {
  const head = `--${boundary}\r\nContent-Disposition: form-data; name="image"; filename="shot.png"\r\nContent-Type: image/png\r\n\r\n`;
  return Buffer.concat([Buffer.from(head, 'latin1'), bytes, Buffer.from(`\r\n--${boundary}--\r\n`, 'latin1')]);
}

test('raw bytes are the picture, unwrapped', () => {
  const carried = readPictureBody(new Uint8Array(png), 'application/octet-stream');
  assert.equal(carried.ok, true);
  if (carried.ok) assert.equal(Buffer.from(carried.picture).equals(png), true);
});

test('a form field around the picture is opened, byte for byte', () => {
  const boundary = '----SussburyForm7f3a';
  const body = formAround(png, boundary);
  assert.equal(isMultipart(`multipart/form-data; boundary=${boundary}`), true);
  const carried = readPictureBody(new Uint8Array(body), `multipart/form-data; boundary=${boundary}`);
  assert.equal(carried.ok, true);
  if (carried.ok) {
    assert.equal(Buffer.from(carried.picture).equals(png), true);
    // What comes out is still a picture, so the reader is asked to read it.
    assert.equal(isPictureKind(sniffKind(carried.picture)), true);
  }
});

test('a quoted boundary is read the same way', () => {
  const boundary = 'SussburyBoundary9c';
  const body = formAround(png, boundary);
  const carried = readPictureBody(new Uint8Array(body), `multipart/form-data; boundary="${boundary}"`);
  assert.equal(carried.ok, true);
  if (carried.ok) assert.equal(Buffer.from(carried.picture).equals(png), true);
});

test('a form with no file in it is answered, not read', () => {
  const boundary = '----EmptyForm';
  const body = Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="note"\r\n\r\nhello\r\n--${boundary}--\r\n`, 'latin1');
  const carried = readPictureBody(new Uint8Array(body), `multipart/form-data; boundary=${boundary}`);
  assert.equal(carried.ok, false);
  assert.equal(pictureFromMultipart(new Uint8Array(body), `multipart/form-data; boundary=${boundary}`), null);
});

test('a program is refused before the reader is spent on it', () => {
  // "PK\x03\x04" is a ZIP; without an Android manifest it is a plain archive.
  const zip = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00, 0x08, 0x00]);
  assert.equal(isPayloadKind(sniffKind(new Uint8Array(zip))), true);
  assert.equal(isPictureKind(sniffKind(new Uint8Array(png))), true);
});
