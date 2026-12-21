// The handles a device keeps.
//
// Each contributed message is answered with a plain uuid that names that row and
// nothing else. Keeping it on the device is what lets a deletion find the rows
// even if the server's salt changes: the salted hash is one way back, this is the
// other. Nothing about the person is in it, so losing it costs a row, not a
// secret.

const KEY = 'sussbury_feedback_handles';
const SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MOST = 500;

/** Reads the handles this device holds, newest last. Never throws. */
export function feedbackHandles(): string[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is string => typeof entry === 'string' && SHAPE.test(entry));
  } catch {
    return [];
  }
}

/** Adds one handle, dropping the oldest once the list is full. Never throws. */
export function rememberFeedbackHandle(handle: unknown): void {
  if (typeof handle !== 'string' || !SHAPE.test(handle.trim())) return;
  const value = handle.trim().toLowerCase();
  try {
    const kept = feedbackHandles();
    if (kept.includes(value)) return;
    const next = [...kept, value].slice(-MOST);
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage full or blocked: the salted hash still finds the row */
  }
}
