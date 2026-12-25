import { useEffect, useState } from 'react';
import { BellOff, BellRing } from 'lucide-react';
import { Button, Card } from '../ui';
import { copyFor, type Language } from '../i18n';
import supabase from '../lib/supabase';
import { getAuthHeaders } from '../lib/api';
import { currentSubscription, disableAlerts, enableAlerts, pushSupport, type EnableResult } from '../lib/push-client';

/**
 * The switch that lets the family alert reach this phone.
 *
 * It only appears for someone who actually has people linked to them: a
 * guardian with an empty circle has nothing to be alerted about, and a prompt
 * with nothing behind it is how a notification permission gets denied for good.
 *
 * The permission is asked when the person presses the button, never on load.
 */
export function AlertDevice({ language }: { language: Language }) {
  const copy = copyFor(language);
  const support = pushSupport();
  const [hasCircle, setHasCircle] = useState<boolean | null>(null);
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        if (!cancelled) setHasCircle(false);
        return;
      }
      // A circle is a person linked to this account either way: the family
      // screen writes a trusted contact, and a linked senior carries the
      // guardian on its own profile. Only one of the two was counted, so a
      // guardian who added people from the family screen never saw this switch,
      // and the alert had no device to reach.
      // The linked people come from the server list, the same one the family
      // screen reads, so this switch and that screen cannot disagree about
      // whether there is a circle.
      const [circle, contacts] = await Promise.all([
        fetch('/api/v1/family/alerts', { headers: await getAuthHeaders() })
          .then((response) => (response.ok ? response.json() : null))
          .then((body) => (body?.circle ?? []).length)
          .catch(() => 0),
        supabase.from('trusted_contacts').select('id', { count: 'exact', head: true }).eq('owner_id', user.id),
      ]);
      if (!cancelled) setHasCircle(circle > 0 || (contacts.count ?? 0) > 0);
      const subscription = await currentSubscription();
      if (!cancelled) setOn(Boolean(subscription));
    })();
    return () => { cancelled = true; };
  }, []);

  if (hasCircle !== true) return null;

  const turnOn = async () => {
    setBusy(true);
    setNote(null);
    const result: EnableResult = await enableAlerts();
    setBusy(false);
    if (result === 'on') { setOn(true); return; }
    setNote(result === 'denied' ? copy.alertBlocked : result === 'unsupported' ? copy.alertUnsupported : copy.alertFailed);
  };

  const turnOff = async () => {
    setBusy(true);
    setNote(null);
    const done = await disableAlerts();
    setBusy(false);
    if (done) setOn(false);
    else setNote(copy.alertFailed);
  };

  return (
    <Card className="space-y-2.5">
      <div className="flex items-start gap-2.5">
        {on ? <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-ink" aria-hidden="true" /> : <BellOff className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />}
        <div className="space-y-1">
          <h2 className="text-[15px] font-semibold text-ink">{copy.alertTitle}</h2>
          <p className="text-[13px] leading-relaxed text-muted">{on ? copy.alertOn : copy.alertBody}</p>
        </div>
      </div>

      {support !== 'ready' ? (
        <p className="text-[12px] leading-relaxed text-faint">{copy.alertUnsupported}</p>
      ) : on ? (
        <Button size="sm" variant="secondary" onClick={turnOff} loading={busy}>{copy.alertTurnOff}</Button>
      ) : (
        <Button size="sm" variant="primary" onClick={turnOn} loading={busy}>{copy.alertEnable}</Button>
      )}

      {note ? <p role="alert" className="text-[12px] leading-relaxed text-danger-ink">{note}</p> : null}
    </Card>
  );
}
