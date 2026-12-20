// Web Push to the guardian's own device.
//
// The alert used to stop at a row in family_alerts, which only reaches someone
// who opens the app. This module is the delivery half: it reads the devices a
// guardian registered, sends one notification to each, and forgets a device the
// push service says is gone (404 or 410). A device that fails for any other
// reason is kept, because a push service being briefly unhappy is not the same
// as a phone that no longer exists.
//
// Nothing here holds a message. The notification says that someone in the
// circle checked something dangerous: the same facts the alert row carries, and
// never the body of a message.

// web-push is CommonJS. A namespace import with the interop default picked up
// when it exists works both under tsx (ESM) and in the esbuild CJS bundle.
import * as webpushModule from 'web-push';

const webpush = ((webpushModule as unknown as { default?: typeof webpushModule }).default ??
  webpushModule) as typeof webpushModule;

export interface PushStore {
  from: (table: string) => any;
}

export interface PushEnv {
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  VAPID_SUBJECT?: string;
}

export interface PushSubscriptionRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface PushPayload {
  title: string;
  body: string;
  /** Where a tap should land. The app opens on its own first screen. */
  url: string;
}

const SUBJECT = 'mailto:support@sussbury.com';

export function pushConfigured(env: PushEnv = process.env): boolean {
  return Boolean((env.VAPID_PUBLIC_KEY ?? '').trim() && (env.VAPID_PRIVATE_KEY ?? '').trim());
}

export function publicKey(env: PushEnv = process.env): string | null {
  const key = (env.VAPID_PUBLIC_KEY ?? '').trim();
  return key || null;
}

/** The notification, in the language the guardian reads the app in. */
const WORDS: Record<string, { title: string; body: string }> = {
  ar: { title: 'تنبيه من سُسبري', body: 'فحص أحد أفراد دائرتك شيئاً خطيراً. افتح التطبيق لترى ما كان.' },
  en: { title: 'Sussbury alert', body: 'Someone in your family circle checked something dangerous. Open the app to see what it was.' },
  fr: { title: 'Alerte Sussbury', body: "Quelqu'un de votre cercle familial a vérifié quelque chose de dangereux. Ouvrez l'application pour voir quoi." },
  es: { title: 'Aviso de Sussbury', body: 'Alguien de tu círculo familiar ha comprobado algo peligroso. Abre la app para verlo.' },
  de: { title: 'Sussbury-Hinweis', body: 'Jemand aus deinem Familienkreis hat etwas Gefährliches geprüft. Öffne die App, um es zu sehen.' },
  nl: { title: 'Sussbury-melding', body: 'Iemand uit je familiekring heeft iets gevaarlijks gecontroleerd. Open de app om het te zien.' },
};

export function pushPayloadFor(language: string | null | undefined): PushPayload {
  const code = String(language ?? '').trim().toLowerCase();
  const words = WORDS[code] ?? WORDS.en;
  return { title: words.title, body: words.body, url: '/' };
}

export interface PushSendResult {
  sent: number;
  removed: number;
  failed: number;
}

type Sender = (
  subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
  payload: string,
) => Promise<unknown>;

/**
 * Sends one notification to every device the account registered.
 *
 * `send` is injected so the tests can watch what would leave without a push
 * service, and so the module does not depend on web-push at import time.
 */
export async function sendToUser(
  store: PushStore,
  userId: string,
  payload: PushPayload,
  send: Sender,
): Promise<PushSendResult> {
  const result: PushSendResult = { sent: 0, removed: 0, failed: 0 };

  let rows: PushSubscriptionRow[] = [];
  try {
    const { data } = await store
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .eq('user_id', userId);
    rows = (data ?? []) as PushSubscriptionRow[];
  } catch {
    return result;
  }

  const body = JSON.stringify(payload);
  for (const row of rows) {
    try {
      await send({ endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } }, body);
      result.sent += 1;
    } catch (error: any) {
      const status = Number(error?.statusCode ?? 0);
      if (status === 404 || status === 410) {
        // The push service says this device is gone. Forget it.
        try {
          await store.from('push_subscriptions').delete().eq('id', row.id);
          result.removed += 1;
        } catch {
          result.failed += 1;
        }
      } else {
        result.failed += 1;
        console.error('[Sussbury Push]: send failed:', error?.message || error);
      }
    }
  }

  return result;
}

/** The deliverer the alert path uses: configured keys, real push service. */
export function buildPushDeliverer(
  store: PushStore,
  env: PushEnv = process.env,
): ((guardianId: string, payload: PushPayload) => Promise<PushSendResult>) | null {
  if (!pushConfigured(env)) return null;

  webpush.setVapidDetails(
    (env.VAPID_SUBJECT ?? '').trim() || SUBJECT,
    (env.VAPID_PUBLIC_KEY ?? '').trim(),
    (env.VAPID_PRIVATE_KEY ?? '').trim(),
  );

  const send: Sender = (subscription, payload) =>
    webpush.sendNotification(subscription, payload, { TTL: 900 });
  return (guardianId, payload) => sendToUser(store, guardianId, payload, send);
}
