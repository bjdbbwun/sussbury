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

/**
 * What kind of alert this is. The words differ, and so does what the person
 * reading them should do.
 */
export type PushKind = 'threat' | 'sos';

export interface PushContext {
  /** The alert row, so a tap lands on that alert and not on the first screen. */
  alertId?: string | null;
  kind?: PushKind;
  /** The name of the person the alert is about, when the server knows it. */
  name?: string | null;
}

/**
 * The notification, in the language the guardian reads the app in.
 *
 * Two things it must do, and a third it must not: say what happened, say what
 * to do about it in one sentence a person can act on while standing up, and
 * never carry the checked message's text. A push about an alert that does not
 * say what to do is a push that makes someone open an app to find out how
 * worried to be.
 */
const WORDS: Record<string, {
  threatTitle: string;
  threatBody: (name: string) => string;
  sosTitle: string;
  sosBody: (name: string) => string;
}> = {
  ar: {
    threatTitle: 'تحذير: فحص خطير',
    threatBody: (name) => `${name} فحص شيئًا خطيرًا. لا تفتح الرابط، ولا تعطِ أي معلومة، وتكلم معه الآن.`,
    sosTitle: 'طلب نجدة',
    sosBody: (name) => `${name} طلب النجدة. اتصل به الآن، وإن لم يجب فاتصل بمن هو معه.`,
  },
  en: {
    threatTitle: 'Warning: a dangerous check',
    threatBody: (name) => `${name} checked something dangerous. Do not open the link, give no information, and talk to them now.`,
    sosTitle: 'SOS',
    sosBody: (name) => `${name} asked for help. Call them now; if there is no answer, call whoever is with them.`,
  },
  fr: {
    threatTitle: 'Alerte : vérification dangereuse',
    threatBody: (name) => `${name} a vérifié quelque chose de dangereux. N’ouvrez pas le lien, ne donnez aucune information et parlez-lui maintenant.`,
    sosTitle: 'SOS',
    sosBody: (name) => `${name} demande de l’aide. Appelez-le maintenant ; sans réponse, appelez la personne qui est avec lui.`,
  },
  es: {
    threatTitle: 'Aviso: comprobación peligrosa',
    threatBody: (name) => `${name} ha comprobado algo peligroso. No abras el enlace, no des información y habla con esa persona ahora.`,
    sosTitle: 'SOS',
    sosBody: (name) => `${name} pide ayuda. Llámale ahora; si no responde, llama a quien esté con él.`,
  },
  de: {
    threatTitle: 'Warnung: gefährliche Prüfung',
    threatBody: (name) => `${name} hat etwas Gefährliches geprüft. Öffne den Link nicht, gib keine Information und sprich jetzt mit der Person.`,
    sosTitle: 'SOS',
    sosBody: (name) => `${name} bittet um Hilfe. Ruf jetzt an; wenn niemand abnimmt, ruf die Person an, die dabei ist.`,
  },
  nl: {
    threatTitle: 'Waarschuwing: gevaarlijke controle',
    threatBody: (name) => `${name} heeft iets gevaarlijks gecontroleerd. Open de link niet, geef geen informatie en bel nu met die persoon.`,
    sosTitle: 'SOS',
    sosBody: (name) => `${name} vraagt om hulp. Bel nu; als er niemand opneemt, bel wie er bij is.`,
  },
};

export function pushPayloadFor(
  language: string | null | undefined,
  context: PushContext = {},
): PushPayload {
  // The app stores the language by its name («Arabic»), the push table is keyed
  // by its code («ar»), and the lookup between them was missing: every guardian
  // whose profile said «Arabic» got the English sentence, with an Arabic name in
  // the middle of it.
  const named: Record<string, string> = {
    arabic: 'ar', english: 'en', french: 'fr', spanish: 'es', german: 'de', dutch: 'nl',
  };
  const raw = String(language ?? '').trim().toLowerCase();
  const code = named[raw] ?? raw;
  const words = WORDS[code] ?? WORDS.en;
  const name = String(context.name ?? '').trim() || (code === 'ar' ? 'فرد من دائرتك' : 'Someone in your circle');
  const sos = context.kind === 'sos';
  // A tap lands on the alert itself. The first screen would make the person
  // find the alert again in a list, which is the opposite of an alert.
  const url = context.alertId ? `/family?alert=${encodeURIComponent(context.alertId)}` : '/family';
  return {
    title: sos ? words.sosTitle : words.threatTitle,
    body: sos ? words.sosBody(name) : words.threatBody(name),
    url,
  };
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
