// The SMS half of the family alert, behind a switch.
//
// A guardian who has no app on their phone cannot receive a push, and an alert
// that only lives inside the app reaches nobody. SMS reaches any phone, and it
// costs money per message, so it stays off until a provider is chosen and paid
// for: SMS_PROVIDER is the switch, and nothing else changes.
//
// Two providers are wired, both plain HTTPS:
//   - adasms  (Moroccan, prepaid in MAD, 0.49 MAD HT per segment on the entry
//             plan, +212 numbers only, Arabic costs 70 characters per segment)
//   - twilio  (international, about $0.2244 per segment to Morocco)
//
// What is sent is the same sentence the push carries: someone in the circle
// checked something dangerous. Never the message itself.

export interface SmsEnv {
  SMS_PROVIDER?: string;
  SMS_API_KEY?: string;
  SMS_SENDER?: string;
  SMS_URL?: string;
  TWILIO_ACCOUNT_SID?: string;
  TWILIO_AUTH_TOKEN?: string;
  TWILIO_FROM?: string;
}

export type SmsProvider = 'adasms' | 'twilio';

export type SmsReason = 'sent' | 'off' | 'no-phone' | 'failed';

export interface SmsResult {
  sent: boolean;
  reason: SmsReason;
}

const ADASMS_URL = 'https://api.adasms.ma/v1/messages';

export function smsProvider(env: SmsEnv = process.env): SmsProvider | null {
  const name = String(env.SMS_PROVIDER ?? '').trim().toLowerCase();
  if (name === 'adasms' || name === 'twilio') return name;
  return null;
}

export function smsConfigured(env: SmsEnv = process.env): boolean {
  const provider = smsProvider(env);
  if (!provider) return false;
  if (provider === 'adasms') return Boolean(String(env.SMS_API_KEY ?? '').trim());
  return Boolean(
    String(env.TWILIO_ACCOUNT_SID ?? '').trim() &&
      String(env.TWILIO_AUTH_TOKEN ?? '').trim() &&
      String(env.TWILIO_FROM ?? '').trim(),
  );
}

/**
 * The sentence, kept to one segment where it can be.
 *
 * Arabic is Unicode to an SMS gateway, which means 70 characters per segment
 * rather than 160, so the Arabic line is written short on purpose.
 */
const WORDS: Record<string, string> = {
  ar: 'تنبيه سُسبري: فحص أحد أفراد دائرتك شيئاً خطيراً. افتح التطبيق.',
  en: 'Sussbury: someone in your family circle checked something dangerous. Open the app.',
  fr: "Sussbury : quelqu'un de votre cercle a verifie quelque chose de dangereux. Ouvrez l'app.",
  es: 'Sussbury: alguien de tu circulo ha comprobado algo peligroso. Abre la app.',
  de: 'Sussbury: jemand aus deinem Kreis hat etwas Gefaehrliches geprueft. Oeffne die App.',
  nl: 'Sussbury: iemand uit je kring controleerde iets gevaarlijks. Open de app.',
};

export function smsTextFor(language: string | null | undefined): string {
  const code = String(language ?? '').trim().toLowerCase();
  return WORDS[code] ?? WORDS.en;
}

/** A Moroccan mobile number in the one shape a gateway expects. */
export function normaliseMoroccanPhone(raw: string | null | undefined): string | null {
  const digits = String(raw ?? '').replace(/[^\d+]/g, '');
  if (/^\+212\d{9}$/.test(digits)) return digits;
  if (/^212\d{9}$/.test(digits)) return `+${digits}`;
  if (/^0\d{9}$/.test(digits)) return `+212${digits.slice(1)}`;
  return null;
}

type FetchLike = (
  url: string,
  init: Record<string, unknown>,
) => Promise<{ ok: boolean; status: number; text: () => Promise<string> }>;

export async function sendSms(
  to: string | null | undefined,
  text: string,
  options: { env?: SmsEnv; fetchImpl?: FetchLike } = {},
): Promise<SmsResult> {
  const env = options.env ?? process.env;
  const provider = smsProvider(env);
  if (!provider || !smsConfigured(env)) return { sent: false, reason: 'off' };

  const phone = normaliseMoroccanPhone(to);
  if (!phone) return { sent: false, reason: 'no-phone' };

  const doFetch = (options.fetchImpl ?? (fetch as unknown as FetchLike)) as FetchLike;
  const sender = String(env.SMS_SENDER ?? '').trim();

  try {
    if (provider === 'adasms') {
      const response = await doFetch(String(env.SMS_URL ?? '').trim() || ADASMS_URL, {
        method: 'POST',
        headers: {
          'X-API-Key': String(env.SMS_API_KEY ?? '').trim(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          to: phone,
          text,
          ...(sender ? { from: sender } : {}),
          type: 'alert',
        }),
      });
      if (!response.ok) {
        console.error('[Sussbury SMS] adasms refused:', response.status, (await response.text()).slice(0, 200));
        return { sent: false, reason: 'failed' };
      }
      return { sent: true, reason: 'sent' };
    }

    const sid = String(env.TWILIO_ACCOUNT_SID ?? '').trim();
    const token = String(env.TWILIO_AUTH_TOKEN ?? '').trim();
    const from = String(env.TWILIO_FROM ?? '').trim();
    const body = new URLSearchParams({ To: phone, From: from, Body: text });
    const response = await doFetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    });
    if (!response.ok) {
      console.error('[Sussbury SMS] twilio refused:', response.status, (await response.text()).slice(0, 200));
      return { sent: false, reason: 'failed' };
    }
    return { sent: true, reason: 'sent' };
  } catch (error: any) {
    console.error('[Sussbury SMS]:', error?.message || error);
    return { sent: false, reason: 'failed' };
  }
}
