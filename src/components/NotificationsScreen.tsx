// Notifications: what the circle told us, and what to do about it.
//
// Every row is a family_alerts record that exists. A row opens on its own detail
// (/notifications?alert=<id>), which shows what happened, what to do, and the
// location only while it is still within the 24 hours the alert keeps it.

import { useCallback, useEffect, useState } from 'react';
import supabase from '../lib/supabase';
import { getAuthHeaders } from '../lib/api';

const C = {
  surface: 'var(--surface)',
  line: 'var(--line)',
  ink: 'var(--ink)',
  ink2: 'var(--muted)',
  ink3: 'var(--faint)',
  green: 'var(--accent)',
  warn: 'var(--warn-ink)',
  danger: 'var(--danger-ink)',
};

// The row's own sentence.
//
// The alert stores an English line written by the server («Message checked ·
// dangerous · risk high · …»), and printing it put English in front of an Arabic
// guardian. What the row means is three facts it already carries - who, what was
// checked, and the verdict - so the sentence is built here, in the language of
// the person reading it. The stored string is only a fallback for a row this
// table does not know, and a verdict it cannot name says nothing rather than
// showing a code.

/** What was checked, in the shape the sentence needs it. */
const CHECKED_NOUN: Record<Lang, Record<string, string>> = {
  ar: { message: 'رسالة', url: 'رابطًا', phone: 'رقمًا', image: 'صورة', wallet: 'محفظة' },
  en: { message: 'a message', url: 'a link', phone: 'a number', image: 'a picture', wallet: 'a wallet' },
  fr: { message: 'un message', url: 'un lien', phone: 'un numéro', image: 'une image', wallet: 'un portefeuille' },
  es: { message: 'un mensaje', url: 'un enlace', phone: 'un número', image: 'una imagen', wallet: 'una cartera' },
  de: { message: 'eine Nachricht', url: 'einen Link', phone: 'eine Nummer', image: 'ein Bild', wallet: 'eine Wallet' },
  nl: { message: 'een bericht', url: 'een link', phone: 'een nummer', image: 'een afbeelding', wallet: 'een wallet' },
};

/** The same noun with its adjective, per verdict. */
const QUALIFIED: Record<Lang, Record<'dangerous' | 'suspicious', Record<string, string>>> = {
  ar: {
    dangerous: { message: 'رسالة خطيرة', url: 'رابطًا خطيرًا', phone: 'رقمًا خطيرًا', image: 'صورة خطيرة', wallet: 'محفظة خطيرة' },
    suspicious: { message: 'رسالة مريبة', url: 'رابطًا مريبًا', phone: 'رقمًا مريبًا', image: 'صورة مريبة', wallet: 'محفظة مريبة' },
  },
  en: {
    dangerous: { message: 'a dangerous message', url: 'a dangerous link', phone: 'a dangerous number', image: 'a dangerous picture', wallet: 'a dangerous wallet' },
    suspicious: { message: 'a suspicious message', url: 'a suspicious link', phone: 'a suspicious number', image: 'a suspicious picture', wallet: 'a suspicious wallet' },
  },
  fr: {
    dangerous: { message: 'un message dangereux', url: 'un lien dangereux', phone: 'un numéro dangereux', image: 'une image dangereuse', wallet: 'un portefeuille dangereux' },
    suspicious: { message: 'un message suspect', url: 'un lien suspect', phone: 'un numéro suspect', image: 'une image suspecte', wallet: 'un portefeuille suspect' },
  },
  es: {
    dangerous: { message: 'un mensaje peligroso', url: 'un enlace peligroso', phone: 'un número peligroso', image: 'una imagen peligrosa', wallet: 'una cartera peligrosa' },
    suspicious: { message: 'un mensaje sospechoso', url: 'un enlace sospechoso', phone: 'un número sospechoso', image: 'una imagen sospechosa', wallet: 'una cartera sospechosa' },
  },
  de: {
    dangerous: { message: 'eine gefährliche Nachricht', url: 'einen gefährlichen Link', phone: 'eine gefährliche Nummer', image: 'ein gefährliches Bild', wallet: 'eine gefährliche Wallet' },
    suspicious: { message: 'eine verdächtige Nachricht', url: 'einen verdächtigen Link', phone: 'eine verdächtige Nummer', image: 'ein verdächtiges Bild', wallet: 'eine verdächtige Wallet' },
  },
  nl: {
    dangerous: { message: 'een gevaarlijk bericht', url: 'een gevaarlijke link', phone: 'een gevaarlijk nummer', image: 'een gevaarlijke afbeelding', wallet: 'een gevaarlijke wallet' },
    suspicious: { message: 'een verdacht bericht', url: 'een verdachte link', phone: 'een verdacht nummer', image: 'een verdachte afbeelding', wallet: 'een verdachte wallet' },
  },
};

const CHECKED_VERB: Record<Lang, (who: string, what: string) => string> = {
  ar: (who, what) => `${who} فحص ${what}`,
  en: (who, what) => `${who} checked ${what}`,
  fr: (who, what) => `${who} a vérifié ${what}`,
  es: (who, what) => `${who} comprobó ${what}`,
  de: (who, what) => `${who} hat ${what} geprüft`,
  nl: (who, what) => `${who} controleerde ${what}`,
};

const SOMEONE: Record<Lang, string> = {
  ar: 'فرد من دائرتك',
  en: 'Someone in your circle',
  fr: 'Quelqu’un de votre cercle',
  es: 'Alguien de tu círculo',
  de: 'Jemand aus deinem Kreis',
  nl: 'Iemand uit je kring',
};

function alertLine(row: AlertRow & { memberName?: string | null }, lang: Lang): string {
  const kind = String(row.content_type ?? '');
  const who = String(row.memberName ?? '').trim() || SOMEONE[lang];
  const verdict = String(row.verdict ?? '').toLowerCase();
  if (verdict !== 'dangerous' && verdict !== 'suspicious') return '';
  const what = QUALIFIED[lang][verdict][kind] ?? QUALIFIED[lang][verdict].message;
  return CHECKED_VERB[lang](who, what);
}

type Lang = 'ar' | 'en' | 'fr' | 'es' | 'de' | 'nl';
const LANG: Record<string, Lang> = { Arabic: 'ar', English: 'en', French: 'fr', Spanish: 'es', German: 'de', Dutch: 'nl' };

const COPY: Record<Lang, Record<string, string>> = {
  ar: {
    sub: 'كل التنبيهات المهمة',
    all: 'الكل',
    alerts: 'تنبيهات',
    family: 'العائلة',
    empty: 'لا تنبيهات بعد.',
    emptySub: 'حين يعود فحص على حسابك أو على حساب فرد في حلقتك خطيرًا، يظهر التنبيه هنا.',
    happened: 'ما حدث',
    todo: 'ما يجب فعله',
    place: 'الموقع',
    placeGone: 'انتهت مدة حفظ الموقع (24 ساعة).',
    back: 'رجوع',
    unread: 'غير مقروء',
  },
  en: {
    sub: 'Everything worth knowing',
    all: 'All',
    alerts: 'Alerts',
    family: 'Family',
    empty: 'No alerts yet.',
    emptySub: 'When a check on your account or on someone in your circle comes back dangerous, the alert appears here.',
    happened: 'What happened',
    todo: 'What to do',
    place: 'Location',
    placeGone: 'The location is no longer kept (24 hours).',
    back: 'Back',
    unread: 'Unread',
  },
  fr: {
    sub: 'Tout ce qu’il faut savoir',
    all: 'Tout',
    alerts: 'Alertes',
    family: 'Famille',
    empty: 'Pas encore d’alerte.',
    emptySub: 'Quand une vérification sur votre compte ou sur celui d’un proche revient dangereuse, l’alerte apparaît ici.',
    happened: 'Ce qui s’est passé',
    todo: 'Ce qu’il faut faire',
    place: 'Position',
    placeGone: 'La position n’est plus conservée (24 heures).',
    back: 'Retour',
    unread: 'Non lu',
  },
  es: {
    sub: 'Todo lo que conviene saber',
    all: 'Todo',
    alerts: 'Avisos',
    family: 'Familia',
    empty: 'Todavía no hay avisos.',
    emptySub: 'Cuando una comprobación en tu cuenta o en la de un familiar sale peligrosa, el aviso aparece aquí.',
    happened: 'Lo que pasó',
    todo: 'Lo que hay que hacer',
    place: 'Ubicación',
    placeGone: 'La ubicación ya no se guarda (24 horas).',
    back: 'Volver',
    unread: 'Sin leer',
  },
  de: {
    sub: 'Alles, was man wissen sollte',
    all: 'Alle',
    alerts: 'Warnungen',
    family: 'Familie',
    empty: 'Noch keine Warnung.',
    emptySub: 'Wenn eine Prüfung in deinem Konto oder im Konto eines Angehörigen gefährlich ausfällt, erscheint die Warnung hier.',
    happened: 'Was passiert ist',
    todo: 'Was zu tun ist',
    place: 'Standort',
    placeGone: 'Der Standort wird nicht mehr gespeichert (24 Stunden).',
    back: 'Zurück',
    unread: 'Ungelesen',
  },
  nl: {
    sub: 'Alles wat je moet weten',
    all: 'Alles',
    alerts: 'Meldingen',
    family: 'Familie',
    empty: 'Nog geen melding.',
    emptySub: 'Wanneer een controle op jouw rekening of op die van een familielid gevaarlijk uitvalt, verschijnt de melding hier.',
    happened: 'Wat er gebeurde',
    todo: 'Wat je moet doen',
    place: 'Locatie',
    placeGone: 'De locatie wordt niet meer bewaard (24 uur).',
    back: 'Terug',
    unread: 'Ongelezen',
  },
};

interface AlertRow {
  id: string;
  alert_type: string | null;
  content_type?: string | null;
  message: string | null;
  verdict: string | null;
  risk_level: string | null;
  is_read: boolean | null;
  created_at: string;
  location_lat: number | null;
  location_lng: number | null;
  location_at: string | null;
}

export interface NotificationsScreenProps {
  language: string;
  userId: string;
  /** From /notifications?alert=<id>: that alert opens by itself. */
  openAlertId?: string | null;
  onBack?: () => void;
}

export function NotificationsScreen({ language, userId, openAlertId = null }: NotificationsScreenProps) {
  const t = COPY[LANG[language] ?? 'ar'];
  const [rows, setRows] = useState<AlertRow[]>([]);
  const [filter, setFilter] = useState<'all' | 'alerts' | 'family'>('all');
  const [openId, setOpenId] = useState<string | null>(openAlertId);

  // Read from the server: the table is closed to the browser, so a direct
  // select here would come back empty with a permission error nobody sees.
  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/v1/family/alerts', { headers: await getAuthHeaders() });
      if (!response.ok) return;
      const body = (await response.json()) as {
        me?: { alerts?: AlertRow[] };
        circle?: Array<{ id: string; name: string | null; alerts?: AlertRow[] }>;
      };
      // Two kinds of alert reach this screen, and only one of them was read: the
      // alerts about me. The ones about the people I guard came back in the same
      // answer and were dropped on the floor, so a guardian's notification list
      // stayed empty while the alert sat in the member's own sheet.
      const mine = (body.me?.alerts ?? []).map((alert) => ({ ...alert, memberName: null as string | null }));
      const guarded = (body.circle ?? []).flatMap((member) =>
        (member.alerts ?? []).map((alert) => ({ ...alert, memberName: member.name })),
      );
      const all = [...mine, ...guarded].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
      setRows(all as AlertRow[]);
    } catch {
      // Nothing is shown rather than something invented.
    }
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!openAlertId) return;
    setOpenId(openAlertId);
    // Reading an alert marks it read; the bell's dot counts the unread ones.
    void (async () => {
      try {
        await fetch('/api/v1/family/alerts/read', {
          method: 'POST',
          headers: await getAuthHeaders(),
          body: JSON.stringify({ id: openAlertId }),
        });
      } finally {
        void load();
      }
    })();
  }, [openAlertId, userId, load]);

  const visible = rows.filter((row) => {
    if (filter === 'all') return true;
    const type = (row.alert_type ?? '').toLowerCase();
    if (filter === 'family') return type.includes('family') || type.includes('sos') || type.includes('circle');
    return !(type.includes('family') || type.includes('sos') || type.includes('circle'));
  });

  const open = openId ? rows.find((row) => row.id === openId) ?? null : null;

  const when = (iso: string) => {
    const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    if (minutes < 1) return 'الآن';
    if (minutes < 60) return `${minutes} دقيقة`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${hours} ساعة`;
    return `${Math.round(hours / 24)} يوم`;
  };

  const ink = (row: AlertRow) =>
    (row.verdict ?? '').toLowerCase() === 'dangerous' ? C.danger : (row.verdict ?? '').toLowerCase() === 'suspicious' ? C.warn : C.ink2;

  if (open) {
    const fresh = open.location_at && Date.now() - new Date(open.location_at).getTime() < 24 * 3600 * 1000;
    return (
      <div className="space-y-4 pb-6" style={{ color: C.ink }}>
        <button
          type="button"
          onClick={() => {
            setOpenId(null);
            if (window.location.search) window.history.replaceState(null, '', window.location.pathname);
          }}
          className="rounded-full px-3 py-1.5 text-[12.5px]"
          style={{ border: `1px solid ${C.line}`, color: C.ink2 }}
        >
          {t.back}
        </button>

        <section className="rounded-[20px] p-4" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
          <p className="text-[12px]" style={{ color: C.ink3 }}>{t.happened}</p>
          <p className="mt-1 text-[15px] font-semibold leading-[1.7]" style={{ color: ink(open) }}>
            {open.message ?? open.alert_type ?? '—'}
          </p>
          <p className="mt-1 text-[11.5px]" style={{ color: C.ink3 }}>{when(open.created_at)}</p>
        </section>

        <section className="rounded-[20px] p-4" style={{ background: 'rgba(255,122,107,0.10)', border: '1px solid rgba(255,122,107,0.28)' }}>
          <p className="text-[13px] font-semibold" style={{ color: C.danger }}>{t.todo}</p>
          <p className="mt-1 text-[13px] leading-[1.75]" style={{ color: C.ink2 }}>
            {(open.verdict ?? '').toLowerCase() === 'dangerous'
              ? 'لا تفتح الرابط، ولا تعطِ أي معلومة، ولا ترسل مالًا.'
              : 'تحقق من المرسل بقناة أخرى تعرفها قبل أي خطوة.'}
          </p>
        </section>

        <section className="rounded-[20px] p-4" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
          <p className="text-[12px]" style={{ color: C.ink3 }}>{t.place}</p>
          <p className="mt-1 text-[13px]" style={{ color: C.ink2 }}>
            {fresh && open.location_lat != null && open.location_lng != null
              ? `${open.location_lat.toFixed(4)}, ${open.location_lng.toFixed(4)}`
              : t.placeGone}
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-6" style={{ color: C.ink }}>
      <p className="text-[13px]" style={{ color: C.ink2 }}>{t.sub}</p>

      <div className="flex gap-2">
        {(['all', 'alerts', 'family'] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className="rounded-full px-3.5 py-1.5 text-[12.5px]"
            style={{
              background: filter === key ? 'rgba(61,220,151,0.14)' : 'transparent',
              border: `1px solid ${filter === key ? 'rgba(61,220,151,0.30)' : C.line}`,
              color: filter === key ? C.green : C.ink2,
            }}
          >
            {key === 'all' ? t.all : key === 'alerts' ? t.alerts : t.family}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <section className="rounded-[20px] p-6 text-center" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
          <p className="text-[14px] font-semibold">{t.empty}</p>
          <p className="mt-2 text-[13px] leading-[1.7]" style={{ color: C.ink2 }}>{t.emptySub}</p>
        </section>
      ) : (
        <ul className="space-y-2">
          {visible.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                onClick={() => {
                  setOpenId(row.id);
                  window.history.replaceState(null, '', `${window.location.pathname}?alert=${row.id}`);
                }}
                className="flex w-full items-start gap-3 rounded-[16px] p-3.5 text-start"
                style={{ background: C.surface, border: `1px solid ${C.line}` }}
              >
                <span aria-hidden className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: ink(row) }} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-semibold leading-[1.6]" style={{ color: C.ink }}>
                    {row.message ?? row.alert_type ?? '—'}
                  </span>
                  <span className="mt-0.5 block text-[11.5px]" style={{ color: C.ink3 }}>{when(row.created_at)}</span>
                </span>
                {row.is_read === false ? (
                  <span className="mt-1 rounded-full px-2 py-0.5 text-[10px]" style={{ background: 'rgba(255,122,107,0.16)', color: C.danger }}>
                    {t.unread}
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
