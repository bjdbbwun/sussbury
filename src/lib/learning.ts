// The feedback loop: what the product learns from, and on what terms.
//
// The rule that shapes this file is consent. A scan is not a training row. A row
// exists only when the person read what would be kept and said yes, and the
// table holds no name and no account id, only a salted hash that exists for one
// reason: so a deletion request can find the rows again.
//
// Why this is worth building at all: there is no public corpus of Moroccan
// Darija scam messages with verdicts someone has checked. Every other source of
// improvement is a guess about a language nobody has collected. This button is
// the corpus.

import { createHash } from "node:crypto";

export type LearningVerdict = "safe" | "suspicious" | "dangerous" | "unknown";

const VERDICTS: LearningVerdict[] = ["safe", "suspicious", "dangerous", "unknown"];

export interface FeedbackPayload {
  /** What the product said. */
  productVerdict: string;
  /** Whether the person agreed with it. */
  agreed: boolean;
  /** What it should have been, when they did not agree. */
  correction?: string | null;
  /** Their own words, optional. */
  note?: string | null;
  /** The message that was checked. */
  message: string;
  language?: string | null;
  /** Which model answered, or "rules-only". */
  model?: string | null;
  /** What was checked: a message, a link, a wallet address or a file. */
  contentKind?: string | null;
  /** The 0-100 score the engine gave, when it gave one. */
  score?: number | null;
  /** The rule codes that fired. Codes only, never page text. */
  signals?: string[] | null;
  /** Which mistake it was, when the person disagreed. */
  reason?: string | null;
  /** The only thing that permits a write. */
  consent: boolean;
}

export interface LearningRow {
  subject_key: string;
  message_text: string;
  product_verdict: LearningVerdict;
  agreed: boolean;
  corrected_verdict: LearningVerdict | null;
  note: string | null;
  language: string;
  model: string;
  content_kind: string;
  risk_score: number | null;
  signals: string[] | null;
  reason: string | null;
  created_at: string;
}

export type Rejection = { ok: false; reason: string };
export type Acceptance = { ok: true; row: LearningRow };

const MAX_MESSAGE = 5000;
const MAX_NOTE = 500;

function asVerdict(value: unknown): LearningVerdict | null {
  const text = String(value ?? "").trim().toLowerCase();
  return (VERDICTS as string[]).includes(text) ? (text as LearningVerdict) : null;
}

/**
 * The deletion handle. A salted hash of the account id, so the learning table
 * cannot be joined back to a person by anyone holding it, and a deletion request
 * can still find every row that person contributed.
 *
 * The pepper is required. Without it the hash is a lookup table of user ids, and
 * a table that cannot be deleted from on request is worse than no table.
 */
export function subjectKeyFor(userId: string, pepper: string): string {
  if (!pepper.trim()) {
    throw new Error("FEEDBACK_PEPPER is not set; refusing to write a learning row that cannot be deleted.");
  }
  return createHash("sha256").update(`${userId}:${pepper}`).digest("hex").slice(0, 32);
}

/**
 * Validates a submission and builds the row, or says why it was refused.
 *
 * Order matters: consent is checked before anything else is even looked at, so a
 * request without it can never be stored by a later change to this function.
 */
export function buildLearningRow(
  payload: Partial<FeedbackPayload>,
  options: { userId: string; pepper: string; now?: Date },
): Acceptance | Rejection {
  if (payload?.consent !== true) {
    return { ok: false, reason: "no_consent" };
  }

  const message = String(payload.message ?? "").trim();
  if (!message) return { ok: false, reason: "empty_message" };
  if (message.length > MAX_MESSAGE) return { ok: false, reason: "message_too_long" };

  const productVerdict = asVerdict(payload.productVerdict);
  if (!productVerdict) return { ok: false, reason: "bad_product_verdict" };

  if (typeof payload.agreed !== "boolean") return { ok: false, reason: "missing_agreement" };

  // A correction only exists when the person said the verdict was wrong, and it
  // has to be one of the four words the product itself uses.
  let corrected: LearningVerdict | null = null;
  if (!payload.agreed) {
    corrected = asVerdict(payload.correction);
    if (!corrected) return { ok: false, reason: "bad_correction" };
    if (corrected === productVerdict) return { ok: false, reason: "correction_matches_verdict" };
  }

  const note = String(payload.note ?? "").trim().slice(0, MAX_NOTE) || null;
  const language = String(payload.language ?? "").trim().slice(0, 20) || "unknown";
  const contentKind = ["message", "url", "wallet", "file"].includes(String(payload.contentKind ?? ""))
    ? String(payload.contentKind)
    : "message";
  const model = String(payload.model ?? "").trim().slice(0, 80) || "rules-only";

  // The score is the engine's own number, so a value that is not a number is
  // dropped rather than guessed at.
  const score =
    typeof payload.score === "number" && Number.isFinite(payload.score)
      ? Math.max(0, Math.min(100, Math.round(payload.score)))
      : null;

  // Signals are rule codes: short, upper case, and never the message itself.
  const signals = Array.isArray(payload.signals)
    ? payload.signals
        .map((code) => String(code ?? "").trim())
        .filter((code) => /^[A-Z][A-Z0-9_]{1,63}$/.test(code))
        .slice(0, 40)
    : null;

  // The quick reason is only meaningful on a disagreement, and only one of the
  // two mistakes the card offers.
  const reason = !payload.agreed && ["scam_missed", "normal_flagged"].includes(String(payload.reason ?? ""))
    ? String(payload.reason)
    : null;

  let subjectKey: string;
  try {
    subjectKey = subjectKeyFor(options.userId, options.pepper);
  } catch (error: any) {
    return { ok: false, reason: "no_pepper" };
  }

  return {
    ok: true,
    row: {
      subject_key: subjectKey,
      message_text: message,
      product_verdict: productVerdict,
      agreed: payload.agreed,
      corrected_verdict: corrected,
      note,
      language,
      model,
      content_kind: contentKind,
      risk_score: score,
      signals: signals && signals.length > 0 ? signals : null,
      reason,
      created_at: (options.now ?? new Date()).toISOString(),
    },
  };
}

/**
 * The export shape. One object per line, which is what a later prompt-building
 * script wants: the message, what the product said, what the person said, and
 * nothing about who they are.
 */
export function toJsonLine(row: Record<string, unknown>): string {
  const allowed = [
    "message_text",
    "product_verdict",
    "agreed",
    "corrected_verdict",
    "note",
    "language",
    "model",
    "content_kind",
    "risk_score",
    "signals",
    "reason",
    "created_at",
  ];
  const picked: Record<string, unknown> = {};
  for (const key of allowed) picked[key] = row[key] ?? null;
  return JSON.stringify(picked);
}

/**
 * Removes every learning row this person contributed.
 *
 * The account id is not in the table, so the deletion recomputes the same hash
 * and deletes by it. Returns how many rows went, and throws rather than
 * pretending when the database refuses: a deletion that silently does nothing
 * is worse than one that fails loudly.
 */
export async function deleteLearningRows(
  // Supabase's builder is thenable rather than a Promise, so the store is typed
  // by what the call resolves to and not by the class it came from.
  store: { rpc: (name: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string } | null }> },
  userId: string,
  pepper: string,
): Promise<number> {
  const subjectKey = subjectKeyFor(userId, pepper);
  const { data, error } = await store.rpc('learning_feedback_delete', { p_subject_key: subjectKey });
  if (error) throw new Error(error.message);
  const removed = Number(data);
  return Number.isFinite(removed) ? removed : 0;
}

/**
 * A second way to find a person's rows, so the promise on the settings screen
 * does not rest on one secret staying the same forever.
 *
 * The salted hash is only as good as the salt: change FEEDBACK_PEPPER and every
 * row written under the old one becomes unreachable by the account that
 * contributed it, while the screen still says deletion removes it. So each row
 * also carries `deletion_handle`, a plain random uuid that is not derived from
 * anything about the person. The screen keeps the handles it was handed and
 * sends them back when the account is deleted; the salted hash still covers the
 * rows written from another device, or before the handles were kept.
 */
const HANDLE_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** At most this many handles travel with a deletion request. */
export const MAX_FEEDBACK_HANDLES = 500;

/** Keeps only strings that are shaped like the uuids this table writes. */
export function feedbackHandlesFrom(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  for (const entry of value) {
    if (typeof entry !== "string") continue;
    const handle = entry.trim().toLowerCase();
    if (!HANDLE_SHAPE.test(handle)) continue;
    seen.add(handle);
    if (seen.size >= MAX_FEEDBACK_HANDLES) break;
  }
  return [...seen];
}

/**
 * Removes the rows whose handles were handed back by the device.
 *
 * Independent of the pepper on purpose. A deployment that has not added the
 * column yet answers with a missing-column error; that is not a failed deletion,
 * because no row can carry a handle that could never be written. Anything else
 * throws, so the account is never reported deleted while rows survive.
 */
export async function deleteLearningRowsByHandle(
  store: { from: (table: string) => any },
  handles: string[],
): Promise<number> {
  const clean = feedbackHandlesFrom(handles);
  if (clean.length === 0) return 0;
  const { data, error } = await store
    .from("learning_feedback")
    .delete()
    .in("deletion_handle", clean)
    .select("id");
  if (error) {
    // 42703 is Postgres "undefined column"; PGRST204 is PostgREST's version of
    // the same thing. Nothing was written under a column that does not exist.
    if (/deletion_handle|undefined column|does not exist/i.test(error.message ?? "") || error.code === "42703" || error.code === "PGRST204") {
      return 0;
    }
    throw new Error(error.message);
  }
  return Array.isArray(data) ? data.length : 0;
}
