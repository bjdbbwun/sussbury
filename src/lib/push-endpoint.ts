// Which URLs a family alert may be sent to.
//
// A subscription row says "send this phone's alerts here", and the endpoint in
// it is a URL the browser's push service handed out. The route checks the shape
// of that URL and that no other account already owns it, but the table itself
// accepted anything: an account could write a row straight into
// push_subscriptions (its own row, its own user_id) with an endpoint pointing at
// a server it runs, and the alert - which carries a family member's name and
// what the scan found - would be posted there.
//
// So the rule is an allowlist of the push services that actually exist, and it
// lives here as well as in the database trigger, so the API can answer with a
// clear refusal instead of a constraint error.

/** The hosts a browser's push service uses, and nothing else. */
export const PUSH_ENDPOINT_HOSTS: string[] = [
  'fcm.googleapis.com',        // Chrome, Edge, Opera, Samsung Internet (Android)
  'android.googleapis.com',    // the older Chrome endpoint shape
  'updates.push.services.mozilla.com', // Firefox
  'push.services.mozilla.com',
  'web.push.apple.com',        // Safari on iOS 16.4+ and macOS
  'notify.windows.com',        // Edge on Windows (subdomains: *.notify.windows.com)
  'wns.windows.com',
];

/**
 * Whether an endpoint is one a browser's push service issued.
 *
 * https only, no credentials in the URL, no port other than the default, and a
 * host that is one of the services above or a subdomain of one of them.
 */
export function isPushEndpoint(value: unknown): boolean {
  const text = String(value ?? '').trim();
  if (!text || text.length > 1000) return false;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:') return false;
  if (url.username || url.password) return false;
  if (url.port && url.port !== '443') return false;
  const host = url.hostname.toLowerCase();
  return PUSH_ENDPOINT_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
}
