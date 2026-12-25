import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { isRtl, type Language } from '../../i18n';
import { onboardingCopy } from '../../i18n/onboarding';
import { getAuthHeaders } from '../../lib/api';
import { CTA, FAINT, GOLD_LIGHT, INK, MUTED } from '../login-v3/tokens';
import { LangPill, ShieldHalo, Wordmark, IconHalo } from '../login-v3/parts';
import { Field, GROUND, PrimaryButton } from '../login-v3/page';
import { Icon } from '../system/Icon';

/* ---------------------------------------------------------------------------
   What a person meets between signing in and the app: the welcome, what the
   app is allowed to do, their name, and the terms.

   Four steps, one ground, one action each. The words are the shared table in
   i18n/onboarding.ts, the same one the Android build reads, so the two builds
   cannot drift apart.

   Only what is real here is offered. The phone build asks for call screening
   and for messages; a browser cannot, so those rows explain and nothing more,
   and the one permission a browser does have - notifications - is asked for
   with the browser's own prompt and reports what the person answered.
--------------------------------------------------------------------------- */

/** The few sentences this flow needs that are not part of the shared table. */
const LOCAL = {
  Arabic: {
        nameMissing: 'اكتب اسمك أولًا.',
    of: 'من',
    skip: 'تخطٍّ الآن',
    nameLabel: 'الاسم',
    profileError: 'لم يُحفظ الاسم. أعد المحاولة بعد قليل.',
    termsFailed: 'لم يُسجَّل موافقتك. أعد المحاولة بعد قليل.',
    notifAsked: 'تم',
    notifBlocked: 'التنبيهات موقوفة في هذا المتصفح. يمكنك تشغيلها من إعدادات الموقع.',
    notifUnsupported: 'المتصفح لا يسمح بهذا التنبيه.',
    stepNames: ['الترحيب', 'الأذونات', 'ملفك', 'الشروط'],
    agree: 'أوافق على شروط الاستخدام وسياسة الخصوصية',
  },
  English: {
        nameMissing: 'Write your name first.',
    of: 'of',
    skip: 'Skip for now',
    nameLabel: 'Name',
    profileError: 'The name was not saved. Try again in a moment.',
    termsFailed: 'Your agreement was not recorded. Try again in a moment.',
    notifAsked: 'Done',
    notifBlocked: 'Notifications are blocked in this browser. You can turn them on in the site settings.',
    notifUnsupported: 'This browser does not offer that notification.',
    stepNames: ['Welcome', 'Permissions', 'Your profile', 'Terms'],
    agree: 'I agree to the terms of use and the privacy policy',
  },
  French: {
        nameMissing: 'Écrivez d’abord votre nom.',
    of: 'sur',
    skip: 'Passer pour l’instant',
    nameLabel: 'Nom',
    profileError: 'Le nom n’a pas été enregistré. Réessayez dans un instant.',
    termsFailed: 'Votre accord n’a pas été enregistré. Réessayez dans un instant.',
    notifAsked: 'Terminé',
    notifBlocked: 'Les notifications sont bloquées dans ce navigateur. Vous pouvez les activer dans les réglages du site.',
    notifUnsupported: 'Ce navigateur ne propose pas cette notification.',
    stepNames: ['Bienvenue', 'Autorisations', 'Votre profil', 'Conditions'],
    agree: 'J’accepte les conditions d’utilisation et la politique de confidentialité',
  },
  Spanish: {
        nameMissing: 'Escribe primero tu nombre.',
    of: 'de',
    skip: 'Omitir por ahora',
    nameLabel: 'Nombre',
    profileError: 'El nombre no se ha guardado. Inténtalo de nuevo en un momento.',
    termsFailed: 'Tu acuerdo no se ha registrado. Inténtalo de nuevo en un momento.',
    notifAsked: 'Hecho',
    notifBlocked: 'Las notificaciones están bloqueadas en este navegador. Puedes activarlas en los ajustes del sitio.',
    notifUnsupported: 'Este navegador no ofrece esa notificación.',
    stepNames: ['Bienvenida', 'Permisos', 'Tu perfil', 'Condiciones'],
    agree: 'Acepto las condiciones de uso y la política de privacidad',
  },
  German: {
        nameMissing: 'Schreib zuerst deinen Namen.',
    of: 'von',
    skip: 'Erst einmal überspringen',
    nameLabel: 'Name',
    profileError: 'Der Name wurde nicht gespeichert. Versuch es gleich noch einmal.',
    termsFailed: 'Deine Zustimmung wurde nicht gespeichert. Versuch es gleich noch einmal.',
    notifAsked: 'Fertig',
    notifBlocked: 'Benachrichtigungen sind in diesem Browser blockiert. Du kannst sie in den Website-Einstellungen erlauben.',
    notifUnsupported: 'Dieser Browser bietet diese Benachrichtigung nicht an.',
    stepNames: ['Willkommen', 'Berechtigungen', 'Ihr Profil', 'Bedingungen'],
    agree: 'Ich stimme den Nutzungsbedingungen und der Datenschutzerklärung zu',
  },
  Dutch: {
        nameMissing: 'Schrijf eerst je naam.',
    of: 'van',
    skip: 'Nu overslaan',
    nameLabel: 'Naam',
    profileError: 'De naam is niet opgeslagen. Probeer het zo opnieuw.',
    termsFailed: 'Je toestemming is niet vastgelegd. Probeer het zo opnieuw.',
    notifAsked: 'Klaar',
    notifBlocked: 'Meldingen zijn geblokkeerd in deze browser. Je kunt ze aanzetten in de site-instellingen.',
    notifUnsupported: 'Deze browser biedt die melding niet aan.',
    stepNames: ['Welkom', 'Machtigingen', 'Je profiel', 'Termijnen'],
    agree: 'Ik ga akkoord met de gebruiksvoorwaarden en het privacybeleid',
  },
} as const;

export function Onboarding({ language, onLanguageChange, onDone, initialName = '', initialPhone = '' }: {
  language: Language;
  onLanguageChange: (language: Language) => void;
  onDone: () => void;
  initialName?: string;
  initialPhone?: string;
}) {
  const c = onboardingCopy[language];
  const t = LOCAL[language] ?? LOCAL.English;
  const rtl = isRtl(language);
  const [step, setStep] = useState(0);
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notif, setNotif] = useState<'idle' | 'granted' | 'blocked' | 'unsupported'>('idle');
  // The terms are agreed to, not walked past: the last button stays out of reach
  // until the box is ticked.
  const [agreed, setAgreed] = useState(false);

  // The browser's own permission state, read once: a person who already allowed
  // notifications should not be offered the button again.
  useEffect(() => {
    if (typeof Notification === 'undefined') setNotif('unsupported');
    else if (Notification.permission === 'granted') setNotif('granted');
    else if (Notification.permission === 'denied') setNotif('blocked');
  }, []);

  const askNotifications = async () => {
    if (typeof Notification === 'undefined') return setNotif('unsupported');
    try {
      const answer = await Notification.requestPermission();
      setNotif(answer === 'granted' ? 'granted' : 'blocked');
    } catch {
      setNotif('blocked');
    }
  };

  const saveProfile = async () => {
    setError(null);
    if (!name.trim()) {
      // Nothing was attempted, so nothing failed: say what to do, not that the
      // service let them down.
      setError(t.nameMissing);
      return;
    }
    setBusy(true);
    try {
      const headers = await getAuthHeaders();
      const response = await fetch('/api/v1/profile', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName: name.trim(), phone: phone.trim() }),
      });
      if (!response.ok) throw new Error(`profile ${response.status}`);
      setStep(3);
    } catch {
      setError(t.profileError);
    } finally {
      setBusy(false);
    }
  };

  // The agreement is a fact about the account, so it is written by the server and
  // not by this device. If it does not land, the person stays on the step and is
  // told, rather than being walked past a consent that was never recorded.
  const acceptTerms = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const headers = await getAuthHeaders();
      const response = await fetch('/api/v1/profile', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ acceptTerms: true }),
      });
      if (!response.ok) throw new Error(`terms ${response.status}`);
      onDone();
    } catch {
      setError(t.termsFailed);
    } finally {
      setBusy(false);
    }
  };

  const dots = (
    <div className="flex items-center justify-center gap-1.5" aria-hidden="true">
      {[0, 1, 2, 3].map((index) => (
        <span
          key={index}
          className="h-1.5 rounded-full transition-all"
          style={{
            width: index === step ? 18 : 6,
            background: index === step ? GOLD_LIGHT : 'rgba(255,255,255,0.18)',
          }}
        />
      ))}
    </div>
  );

  const row = (icon: 'call' | 'notifications', title: string, body: string, action?: ReactNode) => (
    <div className="rounded-[14px] p-3.5" style={{ background: 'rgba(255,255,255,0.028)', border: '1px solid rgba(255,255,255,0.09)' }}>
      <div className="flex items-start gap-2.5">
        <span
          className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
          style={{ background: 'rgba(61,220,151,0.10)', border: '1px solid rgba(61,220,151,0.22)' }}
        >
          <Icon name={icon} size={16} color={GOLD_LIGHT} />
        </span>
        <div className="min-w-0">
          <p className="text-[13.5px] font-medium" style={{ color: INK }}>{title}</p>
          <p className="mt-1 text-[12px] leading-relaxed" style={{ color: MUTED }}>{body}</p>
        </div>
      </div>
      {action ? <div className="mt-2.5">{action}</div> : null}
    </div>
  );

  return (
    <div dir={rtl ? 'rtl' : 'ltr'} className="min-h-[100dvh] w-full overflow-x-hidden" style={GROUND}>
      <div className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col px-5 pb-6 pt-3">
        <header className="flex items-center justify-between gap-2">
          <Wordmark language={language} />
          <LangPill language={language} onLanguageChange={onLanguageChange} />
        </header>

        <main className="flex flex-1 flex-col justify-center py-4">
          <div className="mx-auto w-full max-w-[400px]">
            {step === 0 ? (
              <div className="text-center">
                <div className="flex justify-center"><ShieldHalo size={112} /></div>
                <h1 className="mt-2 text-[21px] font-semibold" style={{ letterSpacing: 0, color: INK }}>{c.welcomeTitle}</h1>
                <p className="mx-auto mt-2 max-w-[38ch] text-[13.5px] leading-relaxed" style={{ color: MUTED }}>{c.welcomeBody}</p>
              </div>
            ) : null}

            {step === 1 ? (
              <div>
                <div className="flex flex-col items-center text-center">
                  <IconHalo icon={<Icon name="notifications" size={26} color={GOLD_LIGHT} />} />
                  <h1 className="mt-2 text-[19px] font-semibold" style={{ letterSpacing: 0, color: INK }}>{c.permissionTitle}</h1>
                </div>
                <div className="mt-4 space-y-2.5">
                  {row(
                    'notifications',
                    c.permissionNotificationsTitle,
                    c.permissionNotificationsBody,
                    notif === 'granted' ? (
                      <span className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px]" style={{ background: 'rgba(61,220,151,0.12)', border: '1px solid rgba(61,220,151,0.30)', color: GOLD_LIGHT }}>
                        <Icon name="check_circle" size={13} color={GOLD_LIGHT} />
                        {c.permissionDone}
                      </span>
                    ) : notif === 'blocked' || notif === 'unsupported' ? (
                      <span className="text-[11.5px] leading-relaxed" style={{ color: FAINT }}>
                        {notif === 'blocked' ? t.notifBlocked : t.notifUnsupported}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void askNotifications()}
                        className="h-8 rounded-full px-3 text-[12px] font-medium"
                        style={{ background: 'rgba(61,220,151,0.14)', border: '1px solid rgba(61,220,151,0.34)', color: GOLD_LIGHT }}
                      >
                        {c.permissionAllow}
                      </button>
                    ),
                  )}
                </div>
              </div>
            ) : null}

            {step === 2 ? (
              <div>
                <div className="flex flex-col items-center text-center">
                  <IconHalo icon={<Icon name="person" size={26} color={GOLD_LIGHT} />} />
                  <h1 className="mt-2 text-[19px] font-semibold" style={{ letterSpacing: 0, color: INK }}>{c.profileSetupTitle}</h1>
                  <p className="mx-auto mt-1.5 max-w-[36ch] text-[13px] leading-relaxed" style={{ color: MUTED }}>{c.profileSetupBody}</p>
                </div>
                <div className="mt-4 space-y-2.5">
                  <Field label={t.nameLabel} value={name} onChange={setName} autoComplete="name" />
                  <Field label={c.profilePhoneLabel} value={phone} onChange={setPhone} type="tel" autoComplete="tel" dir="ltr" />
                </div>
                {error ? (
                  <p role="alert" className="mt-2.5 rounded-[10px] px-2.5 py-2 text-[11.5px]" style={{ color: '#F3B7BF', background: 'rgba(224,90,107,0.10)', border: '1px solid rgba(224,90,107,0.28)' }}>
                    {error}
                  </p>
                ) : null}
              </div>
            ) : null}

            {step === 3 ? (
              <div>
                <div className="flex flex-col items-center text-center">
                  <IconHalo icon={<Icon name="description" size={26} color={GOLD_LIGHT} />} />
                  <h1 className="mt-2 text-[19px] font-semibold" style={{ letterSpacing: 0, color: INK }}>{c.termsTitle}</h1>
                </div>
                <Link
                  to="/terms"
                  className="mt-4 flex items-center justify-between rounded-[14px] px-3.5 py-3 text-[13px]"
                  style={{ background: 'rgba(255,255,255,0.028)', border: '1px solid rgba(255,255,255,0.09)', color: INK }}
                >
                  <span>{c.termsRead}</span>
                  <Icon name="arrow_forward" size={16} color={GOLD_LIGHT} style={{ transform: rtl ? 'none' : 'scaleX(-1)' }} />
                </Link>
                <label className="mt-3 flex cursor-pointer items-start gap-2.5 rounded-[14px] px-3.5 py-3" style={{ background: 'rgba(255,255,255,0.028)', border: `1px solid ${agreed ? 'rgba(61,220,151,0.45)' : 'rgba(255,255,255,0.09)'}` }}>
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(event) => setAgreed(event.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded"
                    style={{ accentColor: GOLD_LIGHT }}
                  />
                  <span className="text-[12.5px] leading-relaxed" style={{ color: INK }}>{t.agree}</span>
                </label>
              </div>
            ) : null}
          </div>
        </main>

        <footer className="space-y-3">
          {dots}
          {step === 0 ? <PrimaryButton label={c.onboardingContinue} type="button" onClick={() => setStep(1)} /> : null}
          {step === 1 ? <PrimaryButton label={c.onboardingContinue} type="button" onClick={() => setStep(2)} /> : null}
          {step === 2 ? (
            <div className="space-y-2">
              <PrimaryButton label={c.profileFinish} type="button" busy={busy} onClick={() => void saveProfile()} />
              <button type="button" onClick={() => setStep(3)} className="w-full text-center text-[12px]" style={{ color: MUTED }}>
                {t.skip}
              </button>
            </div>
          ) : null}
          {step === 3 ? <PrimaryButton label={c.termsAccept} type="button" disabled={!agreed || busy} onClick={() => void acceptTerms()} /> : null}
        </footer>
      </div>
    </div>
  );
}

export const ONBOARDING_STEPS = 4;
