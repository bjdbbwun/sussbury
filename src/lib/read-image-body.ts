// ---------------------------------------------------------------------------
// How the picture arrives.
//
// The reader takes the picture itself as the request body: the bytes are the
// image, and nothing wraps them. A browser still running a bundle from before
// the fix posts it as a form field instead, and a form envelope is not a
// picture. The reader used to hand those bytes to tesseract and answer "the text
// could not be read", which is the failure this file removes. Both shapes are
// accepted here, so a phone that cached the app is fixed by the deploy and not
// by a hard refresh.
// ---------------------------------------------------------------------------

export type PictureBody =
  | { ok: true; picture: Uint8Array }
  | { ok: false; reason: 'no-picture' };

export function isMultipart(contentType: string | undefined | null): boolean {
  return /multipart\/form-data/i.test(contentType ?? '');
}

/** The first part that carries a file, out of a multipart body, or null. */
export function pictureFromMultipart(body: Uint8Array, contentType: string): Uint8Array | null {
  const match = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType);
  const boundary = (match?.[1] ?? match?.[2] ?? '').trim();
  if (!boundary) return null;
  // latin1 maps one byte to one character, so the file's own bytes survive the
  // trip through a string unchanged.
  const text = Buffer.from(body).toString('latin1');
  for (const part of text.split(`--${boundary}`)) {
    const headerEnd = part.indexOf('\r\n\r\n');
    if (headerEnd < 0) continue;
    const headers = part.slice(0, headerEnd);
    if (!/filename=/i.test(headers) && !/name="(image|picture|file)"/i.test(headers)) continue;
    let content = part.slice(headerEnd + 4);
    if (content.endsWith('\r\n')) content = content.slice(0, -2);
    if (content.length < 32) continue;
    return new Uint8Array(Buffer.from(content, 'latin1'));
  }
  return null;
}

/** The picture the request carries, whichever of the two shapes it uses. */
export function readPictureBody(body: Uint8Array, contentType: string | undefined | null): PictureBody {
  if (!isMultipart(contentType)) return { ok: true, picture: body };
  const picture = pictureFromMultipart(body, String(contentType));
  return picture ? { ok: true, picture } : { ok: false, reason: 'no-picture' };
}
