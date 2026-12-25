// The alert a dangerous scan raises by itself.
//
// The person presses nothing. When a check comes back dangerous, the account
// that watches them is told: what was checked, what the answer was, when, and
// the link when the thing checked was a link. It never carries the body of a
// message. A private message must not land in someone else's alert list, and a
// guardian needs the shape of the danger, not the words someone wrote to their
// family.
//
// One alert per scan. The row carries the scan id, so a second attempt for the
// same scan finds the first and stops.
//
// Nothing happens for a warning, for a safe result, for an anonymous scan, or
// for an account with no guardian: no circle means no one to tell.

export interface FamilyAlertStore {
  from: (table: string) => any;
}

/** Postgres' unique-violation code: a second alert for the same scan. */
const UNIQUE_VIOLATION = '23505';

export interface FamilyAlertInput {
  /** The account that ran the scan. */
  seniorId: string | null;
  /** The scan_history row, when it was written. */
  scanId: string | null;
  /** The recorded type: url, message, image or crypto_wallet. */
  contentType: string;
  verdict: string;
  riskLevel: string;
  /** The link, only when the thing checked is a link. */
  link?: string | null;
  at?: Date;
  /**
   * Sends the notification to the guardian's own devices. Called once the row
   * exists, and only then: a push about an alert nobody recorded would be a
   * claim with nothing behind it. A failure here never fails the scan.
   */
  deliver?: (guardianId: string, alertId: string | null) => Promise<unknown>;
}

export type FamilyAlertReason =
  | 'sent'
  | 'not-dangerous'
  | 'no-account'
  | 'no-circle'
  | 'already-sent'
  | 'failed';

export interface FamilyAlertResult {
  notified: boolean;
  alertId: string | null;
  reason: FamilyAlertReason;
}

const WHAT_WAS_CHECKED: Record<string, string> = {
  url: 'Link',
  message: 'Message',
  image: 'Picture',
  crypto_wallet: 'Wallet address',
};

/**
 * The one line the guardian reads. Facts only, never the message body.
 *
 * It used to carry the link as well. A guardian does not need the address to
 * help: what they need is that something dangerous was checked and what to do
 * about it, and a link in a family list is a link someone taps. The row keeps
 * the verdict and the kind; the address stays with the person who checked it.
 */
export function familyAlertMessage(input: FamilyAlertInput): string {
  const at = input.at ?? new Date();
  const what = WHAT_WAS_CHECKED[input.contentType] ?? 'Check';
  const when = `${at.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
  const facts = [`${what} checked`, input.verdict, `risk ${input.riskLevel}`, when];
  return facts.join(' · ');
}

/** A push that fails is a push that did not arrive; it is never a failed scan. */
async function deliverQuietly(
  deliver: ((guardianId: string, alertId: string | null) => Promise<unknown>) | undefined,
  guardianId: string,
  alertId: string | null,
): Promise<void> {
  if (!deliver) return;
  try {
    await deliver(guardianId, alertId);
  } catch (error: any) {
    console.error('[Sussbury Family Alert] delivery failed:', error?.message || error);
  }
}

export async function notifyFamily(
  store: FamilyAlertStore,
  input: FamilyAlertInput,
): Promise<FamilyAlertResult> {
  if (input.verdict !== 'dangerous') {
    return { notified: false, alertId: null, reason: 'not-dangerous' };
  }
  if (!input.seniorId) {
    return { notified: false, alertId: null, reason: 'no-account' };
  }

  try {
    const { data: profile } = await store
      .from('profiles')
      .select('guardian_id')
      .eq('id', input.seniorId)
      .maybeSingle();
    const guardianId = (profile as { guardian_id?: string | null } | null)?.guardian_id ?? null;
    if (!guardianId) {
      return { notified: false, alertId: null, reason: 'no-circle' };
    }

    // The person's history has to carry the same fact the card shows, so a week
    // later they still know what was shared. Bookkeeping: it never fails the
    // alert.
    const markScanNotified = async () => {
      if (!input.scanId) return;
      try {
        await store.from('scan_history').update({ family_notified: true }).eq('id', input.scanId);
      } catch {
        // The alert is what matters; the flag can be repaired from the row.
      }
    };

    // One alert per scan: the scan id is the key, so a retry of the same scan
    // finds the row it already wrote. The family was told either way, which is
    // what the caller is asking.
    if (input.scanId) {
      const { data: existing } = await store
        .from('family_alerts')
        .select('id')
        .eq('threat_id', input.scanId)
        .limit(1);
      const first = Array.isArray(existing) ? existing[0] : existing;
      if (first && (first as { id?: string }).id) {
        await markScanNotified();
        // The alert exists, so the guardian may never have been pushed for it
        // (the first attempt could have died between the row and the send).
        await deliverQuietly(input.deliver, guardianId, (first as { id: string }).id);
        return { notified: true, alertId: (first as { id: string }).id, reason: 'already-sent' };
      }
    }

    const { data, error } = await store
      .from('family_alerts')
      .insert({
        senior_id: input.seniorId,
        guardian_id: guardianId,
        alert_type: 'critical_threat',
        threat_id: input.scanId ?? null,
        // The English line stays for anything that already reads it; these
        // three are what a screen reads to write the sentence in its own words.
        message: familyAlertMessage(input),
        content_type: input.contentType,
        verdict: input.verdict,
        risk_level: input.riskLevel,
        is_read: false,
      })
      .select('id')
      .single();

    if (error) {
      // The unique index on threat_id is the second guard: two requests for the
      // same scan race past the read above, and one of them lands here. The
      // alert exists, so the family was told.
      if ((error as { code?: string }).code === UNIQUE_VIOLATION) {
        await markScanNotified();
        await deliverQuietly(input.deliver, guardianId, null);
        return { notified: true, alertId: null, reason: 'already-sent' };
      }
      console.error('[Sussbury Family Alert]: insert rejected:', error.message);
      return { notified: false, alertId: null, reason: 'failed' };
    }

    const alertId = (data as { id?: string } | null)?.id ?? null;
    await markScanNotified();
    await deliverQuietly(input.deliver, guardianId, alertId);
    return { notified: true, alertId, reason: 'sent' };
  } catch (error: any) {
    // The verdict is the person's answer and it already exists. A missing alert
    // must not turn a dangerous result into an error.
    console.error('[Sussbury Family Alert]:', error?.message || error);
    return { notified: false, alertId: null, reason: 'failed' };
  }
}
