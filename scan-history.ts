// What a scan leaves in the history.
//
// A link is a public address: the person checked it and expects to see it again,
// so it stays. A message is words that belong to them and to whoever wrote them,
// and a truncated copy is still a copy: the first 200 characters of a short
// message are the whole message, and a verification code or a card number sits
// well inside them. So the row keeps the answer, the time, where it came from
// and a neutral label, and never the text.
//
// The model still reads the text on an eligible scan. That is what the notice
// above the field says, in the six languages, and tests/privacy-notice.test.ts
// holds the notice and this row together.

export type HistoryVerdict = 'safe' | 'suspicious' | 'dangerous' | 'unknown';

/** The three entry points the scan screen offers, before a picture is read. */
export type ScanKind = 'url' | 'message' | 'wallet' | 'phone';

/**
 * The type a scan is recorded as.
 *
 * A picture is a picture whatever was read out of it: the person held up their
 * phone at a screenshot, and a row that says "message" or "url" hides that. So
 * the picture wins over the path the content then takes. The other three keep
 * the values they always had, and 'image' is already in the table's CHECK list,
 * so this needs no migration.
 */
export function recordedRiskLevel(verdict: HistoryVerdict | string): 'low' | 'medium' | 'high' {
  if (verdict === 'dangerous') return 'high';
  if (verdict === 'suspicious' || verdict === 'unknown') return 'medium';
  return 'low';
}

export function recordedContentType(kind: ScanKind, fromPicture: boolean): string {
  if (fromPicture) return 'image';
  return kind === 'wallet' ? 'crypto_wallet' : kind;
}

/** The one word a message row shows instead of the message. */
const MESSAGE_LABEL: Record<string, string> = {
  ar: 'رسالة',
  en: 'Message',
  fr: 'Message',
  es: 'Mensaje',
  de: 'Nachricht',
  nl: 'Bericht',
};

/**
 * True when a row's preview is the neutral label rather than a preview.
 *
 * A message row keeps no text, so its preview is the word "Message" in the
 * reader's language. The history used to print that word alone, which read as a
 * broken preview; the screen now says why there is nothing to show.
 */
export function isLabelOnlyPreview(preview: string | null | undefined): boolean {
  const value = String(preview ?? '').trim();
  return value !== '' && Object.values(MESSAGE_LABEL).includes(value);
}

/**
 * The host a message carried, when it carried one.
 *
 * The history line says what was checked. "رسالة" is true and useless: two
 * messages about a parcel and a bank look identical in a list. The address the
 * message pointed at is the one fact that tells them apart, and it is not the
 * person's words - it is the thing that was judged.
 */
export function previewHost(link: string | null | undefined): string {
  const value = String(link ?? '').trim();
  if (!value) return '';
  try {
    return new URL(value).hostname.replace(/^www\./, '').slice(0, 120);
  } catch {
    return '';
  }
}

export function messageHistoryLabel(language: string | null | undefined): string {
  const code = String(language ?? '').trim().toLowerCase();
  return MESSAGE_LABEL[code] ?? MESSAGE_LABEL.en;
}

export interface MessageHistoryInput {
  userId: string | null;
  source: string;
  verdict: HistoryVerdict;
  signals: Array<{ code: string }>;
  /** The language the person is reading the app in, for the neutral label. */
  language?: string | null;
  /** The first link the message carried, if any: the row names its host. */
  link?: string | null;
  /** What the detector thought the message was written in. */
  detectedLanguage?: string | null;
  score: number;
  /** True when the text was read out of a picture rather than typed. */
  fromPicture?: boolean;
}

/**
 * The scan_history row for a message. No field carries the text.
 *
 * A picture is the same: the text read out of it is still the sender's text, so
 * it is not kept either. The preview was the word "message", which next to a
 * row whose chip says "picture" read as a contradiction, so a picture row now
 * carries no preview at all and the chip is the only word on it.
 */
export function buildMessageHistoryRow(input: MessageHistoryInput) {
  const fromPicture = input.fromPicture === true;
  return {
    user_id: input.userId,
    source: input.source,
    content_type: recordedContentType('message', fromPicture),
    // A picture check has no preview: the picture is the person's, and the row
    // does not need a copy of it. A message names the host it pointed at, and
    // falls back to the neutral label when it pointed at nothing. The words
    // themselves are never stored.
    content_preview: fromPicture ? '' : previewHost(input.link) || messageHistoryLabel(input.language),
    verdict: input.verdict,
    threat_type: input.verdict === 'dangerous' ? 'phishing' : 'none',
    risk_level: recordedRiskLevel(input.verdict),
    explanation: input.signals.map((signal) => signal.code).join('; ') || 'NO_SIGNALS',
    language_detected: input.detectedLanguage ?? null,
    risk_score: input.score,
    confidence_score: 0,
    processing_status: 'completed',
    processed_at: new Date().toISOString(),
    processing_error: null,
  };
}
