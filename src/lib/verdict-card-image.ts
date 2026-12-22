// ---------------------------------------------------------------------------
// The verdict as a picture.
//
// A person who has just checked a link wants to send the answer to someone: the
// family group, the person who sent them the message. A screenshot of the app is
// the wrong picture: it carries the phone's chrome, the tabs, and whatever else
// was on the screen. So the card is drawn here, on a canvas, at the size the
// messaging apps show best, with only what the check found.
//
// Nothing about the person goes into it. No name, no email, no phone: the card
// says what was checked, what the answer was, and when. The value that was
// checked is the thing they want to warn about, and it is theirs to share.
// ---------------------------------------------------------------------------

export interface VerdictCardInput {
  /** The verdict word as the engine wrote it: خطر، مشبوه، تعذر التحقق. */
  verdictWord: string;
  /** The colour of that verdict, from the app's own palette. */
  tone: 'safe' | 'suspicious' | 'dangerous' | 'unknown';
  /** The one sentence that says why. */
  headline: string;
  /** The value that was checked: the link, the number, the address. */
  value: string;
  /** The engine's 0-100 score, or null when it made no measurement. */
  score: number | null;
  /** The word for what was checked: رابط، رسالة، محفظة، صورة. */
  kindWord: string;
  /** The line that goes with the picture when it is shared. */
  shareLine: string;
  /** When the check was made, already formatted. */
  date: string;
  /** The app's own name, in the app's own words. */
  appName: string;
  language: string;
}

const WIDTH = 1080;
const HEIGHT = 1350;

const TONE_COLOUR: Record<VerdictCardInput['tone'], string> = {
  dangerous: '#E4637C',
  suspicious: '#E0A34B',
  unknown: '#8FA3BF',
  safe: '#4FBF9A',
};

const BACKGROUND = '#0A1526';
const PANEL = '#0F1E33';
const BORDER = '#1E3554';
const TEXT = '#F2F6FC';
const MUTED = '#93A6C0';
const GOLD = '#7EC4FF';

function isArabic(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

/** Break a sentence into lines that fit the width, measuring as it goes. */
function wrap(context: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = String(text ?? '').split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (context.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function rounded(context: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
}

/**
 * Draw the card and hand back the PNG.
 *
 * Returns null when there is no canvas to draw on, so the caller can say the
 * picture could not be made instead of sharing an empty file.
 */
export async function renderVerdictCard(input: VerdictCardInput): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d');
  if (!context) return null;

  const rtl = isArabic(input.headline) || isArabic(input.verdictWord);
  const colour = TONE_COLOUR[input.tone];

  // Ground and the app's own name.
  context.fillStyle = BACKGROUND;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.fillStyle = GOLD;
  context.font = '700 44px system-ui, -apple-system, "Segoe UI", sans-serif';
  context.textAlign = 'center';
  context.fillText(input.appName, WIDTH / 2, 96);
  context.fillStyle = MUTED;
  context.font = '400 26px system-ui, -apple-system, "Segoe UI", sans-serif';
  context.fillText(input.kindWord, WIDTH / 2, 140);

  // The verdict, in its own colour, inside a panel.
  context.fillStyle = PANEL;
  rounded(context, 70, 190, WIDTH - 140, 420, 36);
  context.fill();
  context.strokeStyle = BORDER;
  context.lineWidth = 2;
  context.stroke();

  context.fillStyle = colour;
  context.font = '700 96px system-ui, -apple-system, "Segoe UI", sans-serif';
  context.fillText(input.verdictWord, WIDTH / 2, 330);

  if (input.score !== null) {
    context.fillStyle = MUTED;
    context.font = '600 34px system-ui, -apple-system, "Segoe UI", sans-serif';
    context.fillText(`${input.score}/100`, WIDTH / 2, 390);
  }

  // The sentence that says why, wrapped, in the reading direction.
  context.direction = rtl ? 'rtl' : 'ltr';
  context.fillStyle = TEXT;
  context.font = '500 40px system-ui, -apple-system, "Segoe UI", sans-serif';
  const headlineLines = wrap(context, input.headline, WIDTH - 220).slice(0, 4);
  let lineY = 470;
  for (const line of headlineLines) {
    context.fillText(line, WIDTH / 2, lineY);
    lineY += 56;
  }

  // What was checked: the thing the person wants to warn about.
  context.direction = 'ltr';
  context.fillStyle = PANEL;
  rounded(context, 70, 660, WIDTH - 140, 240, 30);
  context.fill();
  context.strokeStyle = BORDER;
  context.stroke();

  context.fillStyle = MUTED;
  context.font = '500 28px system-ui, -apple-system, "Segoe UI", sans-serif';
  context.textAlign = 'center';
  context.fillText(input.kindWord, WIDTH / 2, 715);

  context.fillStyle = TEXT;
  context.font = '500 34px ui-monospace, SFMono-Regular, Menlo, monospace';
  const valueLines = wrap(context, input.value, WIDTH - 220).slice(0, 3);
  let valueY = 770;
  for (const line of valueLines) {
    context.fillText(line, WIDTH / 2, valueY);
    valueY += 48;
  }

  // The line to send with it, and the date.
  context.direction = rtl ? 'rtl' : 'ltr';
  context.fillStyle = MUTED;
  context.font = '400 30px system-ui, -apple-system, "Segoe UI", sans-serif';
  const shareLines = wrap(context, input.shareLine, WIDTH - 180).slice(0, 3);
  let shareY = 990;
  for (const line of shareLines) {
    context.fillText(line, WIDTH / 2, shareY);
    shareY += 44;
  }

  context.fillStyle = MUTED;
  context.font = '400 26px system-ui, -apple-system, "Segoe UI", sans-serif';
  context.fillText(input.date, WIDTH / 2, HEIGHT - 90);

  return await new Promise<Blob | null>((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
}

/** Share the picture if the phone can, and download it if it cannot. */
export async function shareOrSaveCard(blob: Blob, filename: string, shareLine: string): Promise<'shared' | 'saved' | 'failed'> {
  const file = new File([blob], filename, { type: 'image/png' });
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { canShare?: (data: ShareData) => boolean }) : null;
  try {
    if (nav?.share && nav.canShare?.({ files: [file] })) {
      await nav.share({ files: [file], text: shareLine });
      return 'shared';
    }
  } catch (error) {
    // A cancelled share is not a failure to build the picture: fall through to
    // the download, which is what a desktop browser needs anyway.
    if (error instanceof Error && error.name === 'AbortError') return 'shared';
  }
  try {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return 'saved';
  } catch {
    return 'failed';
  }
}
