// Asking a phone to receive the family alert.
//
// The permission prompt is only worth showing to a guardian who is standing on
// the family screen, looking at the people they would be alerted about. Asking
// on first load is how a prompt gets denied for good.
//
// What a browser can do here differs, and the screen says so plainly:
//   - Chrome, Edge, Firefox and Samsung Internet on Android: push works in the
//     browser, no install needed.
//   - Safari on iOS 16.4 and later: push works only when the site has been added
//     to the Home Screen and is opened from there. In a normal Safari tab
//     `PushManager` does not exist, and no amount of asking changes that.
//   - iOS before 16.4: no web push at all.
//   - In a private window on any platform: the subscription dies with the window.

import { getAuthHeaders } from './api';

export type PushSupport = 'ready' | 'unsupported' | 'insecure';

export function pushSupport(): PushSupport {
  if (typeof window === 'undefined') return 'unsupported';
  if (!window.isSecureContext) return 'insecure';
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return 'unsupported';
  return 'ready';
}

export type EnableResult = 'on' | 'denied' | 'unsupported' | 'failed';

function keyFromBase64(value: string): Uint8Array {
  const padding = '='.repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const bytes = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index);
  return bytes;
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (pushSupport() !== 'ready') return null;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    return (await registration?.pushManager.getSubscription()) ?? null;
  } catch {
    return null;
  }
}

export async function enableAlerts(): Promise<EnableResult> {
  if (pushSupport() !== 'ready') return 'unsupported';

  try {
    const keyResponse = await fetch('/api/v1/push/key');
    if (!keyResponse.ok) return 'failed';
    const { key } = await keyResponse.json().catch(() => ({ key: null }));
    if (!key) return 'failed';

    // The prompt is asked here, after a person pressed a button that says what
    // it is for, and not before.
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') return 'denied';

    const registration = await navigator.serviceWorker.ready;
    const existing = await registration.pushManager.getSubscription();
    const subscription =
      existing ??
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: keyFromBase64(String(key)),
      }));

    const headers = await getAuthHeaders();
    const response = await fetch('/api/v1/push/subscribe', {
      method: 'POST',
      headers,
      body: JSON.stringify({ subscription: subscription.toJSON() }),
    });
    return response.ok ? 'on' : 'failed';
  } catch (error) {
    console.error('[Sussbury Push] could not subscribe:', error);
    return 'failed';
  }
}

export async function disableAlerts(): Promise<boolean> {
  try {
    const subscription = await currentSubscription();
    if (!subscription) return true;
    const headers = await getAuthHeaders();
    await fetch('/api/v1/push/unsubscribe', {
      method: 'POST',
      headers,
      body: JSON.stringify({ endpoint: subscription.endpoint }),
    });
    await subscription.unsubscribe();
    return true;
  } catch (error) {
    console.error('[Sussbury Push] could not unsubscribe:', error);
    return false;
  }
}
