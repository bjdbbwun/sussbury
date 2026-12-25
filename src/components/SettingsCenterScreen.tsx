// Settings: the account at the top, then one row per place you can go.
//
// Every row leads somewhere real. The appearance row has no chevron and does
// not take a press, because the app is dark and there is nothing to switch: a
// control that looks pressable and does nothing is worse than a line of text.

import { useEffect, useState, type ReactNode } from 'react';
import { getAuthHeaders } from '../lib/api';
import { Icon } from './system/Icon';
import { isRtl, LANGUAGES, type Language } from '../i18n';

const C = {
  surface: 'var(--surface)',
  line: 'var(--line)',
  ink: 'var(--ink)',
  ink2: 'var(--muted)',
  ink3: 'var(--faint)',
  danger: 'var(--danger-ink)',
};

type Lang = 'ar' | 'en' | 'fr' | 'es' | 'de' | 'nl';
const LANG: Record<string, Lang> = { Arabic: 'ar', English: 'en', French: 'fr', Spanish: 'es', German: 'de', Dutch: 'nl' };

const COPY: Record<Lang, Record<string, string>> = {
  ar: {
    editProfile: 'تعديل الاسم والهاتف',
    nameLabel: 'الاسم',
    phoneLabel: 'الهاتف',
    saveProfile: 'حفظ',
    savedProfile: 'حُفظ',
    nameMissing: 'اكتب اسمك أولًا.',
    saveFailed: 'تعذّر الحفظ. أعد المحاولة.',
    account: 'الحساب',
    language: 'اللغة',
    appearance: 'المظهر',
    dark: 'داكن',
    light: 'فاتح',
    notifOn: 'مفعّلة',
    notifOff: 'متوقفة',
    notifUnsupported: 'غير مدعومة',
    notifDenied: 'مرفوضة',
    notifDeniedHow: 'المتصفح رفض الإذن، ولا يمكن للتطبيق أن يسأل مرة أخرى. غيّره من إعدادات الموقع في المتصفح: القفل بجانب العنوان ← الإشعارات ← السماح.',
    notifWorking: 'جارٍ التشغيل…',
    notifFailed: 'تعذّر التشغيل. أعد المحاولة بعد قليل.',
    notifTurnOn: 'شغّل التنبيهات لتصلك تنبيهات العائلة.',
    notifications: 'الإشعارات',
    radar: 'الرادار',
    security: 'أمان الحساب',
    family: 'إدارة العائلة',
    reports: 'التقارير والتصدير',
    about: 'معلومات التطبيق',
    signOut: 'تسجيل الخروج',
    password: 'تغيير كلمة المرور',
    newPassword: 'كلمة المرور الجديدة',
    save: 'حفظ',
    cancel: 'إلغاء',
    saved: 'تم التغيير.',
    failed: 'لم يتم التغيير. تحقق من كلمة المرور الجديدة.',
    deleteAccount: 'حذف الحساب',
    termsAcceptedOn: 'وافقت على الشروط في',
    exportCsv: 'تصدير السجل CSV',
  },
  en: {
    editProfile: 'Edit name and phone',
    nameLabel: 'Name',
    phoneLabel: 'Phone',
    saveProfile: 'Save',
    savedProfile: 'Saved',
    nameMissing: 'Write your name first.',
    saveFailed: 'Could not save. Try again.',
    account: 'Account',
    language: 'Language',
    appearance: 'Appearance',
    dark: 'Dark',
    light: 'Light',
    notifOn: 'On',
    notifOff: 'Off',
    notifUnsupported: 'Not supported',
    notifDenied: 'Refused',
    notifDeniedHow: 'The browser refused the permission and the app cannot ask again. Change it in the site settings: the lock next to the address, Notifications, Allow.',
    notifWorking: 'Turning on…',
    notifFailed: 'Could not turn them on. Try again in a moment.',
    notifTurnOn: 'Turn alerts on so the family alerts reach you.',
    notifications: 'Notifications',
    radar: 'Radar',
    security: 'Account security',
    family: 'Manage the family',
    reports: 'Reports and export',
    about: 'App information',
    signOut: 'Sign out',
    password: 'Change password',
    newPassword: 'New password',
    save: 'Save',
    cancel: 'Cancel',
    saved: 'Changed.',
    failed: 'Not changed. Check the new password.',
    deleteAccount: 'Delete account',
    termsAcceptedOn: 'Accepted the terms on',
    exportCsv: 'Export history as CSV',
  },
  fr: {
    editProfile: 'Modifier le nom et le téléphone',
    nameLabel: 'Nom',
    phoneLabel: 'Téléphone',
    saveProfile: 'Enregistrer',
    savedProfile: 'Enregistré',
    nameMissing: 'Écrivez d’abord votre nom.',
    saveFailed: 'L’enregistrement a échoué. Réessayez.',
    account: 'Compte',
    language: 'Langue',
    appearance: 'Apparence',
    dark: 'Sombre',
    light: 'Clair',
    notifOn: 'Activées',
    notifOff: 'Désactivées',
    notifUnsupported: 'Non prises en charge',
    notifDenied: 'Refusées',
    notifDeniedHow: 'Le navigateur a refusé l’autorisation et l’application ne peut plus la demander. Changez-la dans les réglages du site : le cadenas à côté de l’adresse, Notifications, Autoriser.',
    notifWorking: 'Activation…',
    notifFailed: 'Impossible de les activer. Réessayez dans un instant.',
    notifTurnOn: 'Activez les alertes pour recevoir celles de la famille.',
    notifications: 'Notifications',
    radar: 'Radar',
    security: 'Sécurité du compte',
    family: 'Gérer la famille',
    reports: 'Rapports et export',
    about: 'Informations sur l’application',
    signOut: 'Se déconnecter',
    password: 'Changer le mot de passe',
    newPassword: 'Nouveau mot de passe',
    save: 'Enregistrer',
    cancel: 'Annuler',
    saved: 'Modifié.',
    failed: 'Non modifié. Vérifiez le nouveau mot de passe.',
    deleteAccount: 'Supprimer le compte',
    termsAcceptedOn: 'Conditions acceptées le',
    exportCsv: 'Exporter l’historique en CSV',
  },
  es: {
    editProfile: 'Editar nombre y teléfono',
    nameLabel: 'Nombre',
    phoneLabel: 'Teléfono',
    saveProfile: 'Guardar',
    savedProfile: 'Guardado',
    nameMissing: 'Escribe primero tu nombre.',
    saveFailed: 'No se pudo guardar. Inténtalo de nuevo.',
    account: 'Cuenta',
    language: 'Idioma',
    appearance: 'Apariencia',
    dark: 'Oscuro',
    light: 'Claro',
    notifOn: 'Activados',
    notifOff: 'Desactivados',
    notifUnsupported: 'No disponibles',
    notifDenied: 'Rechazadas',
    notifDeniedHow: 'El navegador rechazó el permiso y la aplicación ya no puede pedirlo. Cámbialo en los ajustes del sitio: el candado junto a la dirección, Notificaciones, Permitir.',
    notifWorking: 'Activando…',
    notifFailed: 'No se pudieron activar. Inténtalo de nuevo en un momento.',
    notifTurnOn: 'Activa las alertas para que te lleguen las de la familia.',
    notifications: 'Notificaciones',
    radar: 'Radar',
    security: 'Seguridad de la cuenta',
    family: 'Gestionar la familia',
    reports: 'Informes y exportación',
    about: 'Información de la aplicación',
    signOut: 'Cerrar sesión',
    password: 'Cambiar la contraseña',
    newPassword: 'Contraseña nueva',
    save: 'Guardar',
    cancel: 'Cancelar',
    saved: 'Cambiado.',
    failed: 'No se cambió. Revisa la contraseña nueva.',
    deleteAccount: 'Eliminar la cuenta',
    termsAcceptedOn: 'Términos aceptados el',
    exportCsv: 'Exportar el historial en CSV',
  },
  de: {
    editProfile: 'Name und Telefon ändern',
    nameLabel: 'Name',
    phoneLabel: 'Telefon',
    saveProfile: 'Speichern',
    savedProfile: 'Gespeichert',
    nameMissing: 'Schreib zuerst deinen Namen.',
    saveFailed: 'Speichern war nicht möglich. Versuch es erneut.',
    account: 'Konto',
    language: 'Sprache',
    appearance: 'Darstellung',
    dark: 'Dunkel',
    light: 'Hell',
    notifOn: 'An',
    notifOff: 'Aus',
    notifUnsupported: 'Nicht unterstützt',
    notifDenied: 'Abgelehnt',
    notifDeniedHow: 'Der Browser hat die Erlaubnis abgelehnt, und die App kann nicht erneut fragen. Ändere es in den Website-Einstellungen: das Schloss neben der Adresse, Benachrichtigungen, Zulassen.',
    notifWorking: 'Wird eingeschaltet…',
    notifFailed: 'Sie konnten nicht eingeschaltet werden. Versuch es gleich noch einmal.',
    notifTurnOn: 'Schalte die Hinweise ein, damit die Familienhinweise ankommen.',
    notifications: 'Benachrichtigungen',
    radar: 'Radar',
    security: 'Kontosicherheit',
    family: 'Familie verwalten',
    reports: 'Berichte und Export',
    about: 'Informationen zur App',
    signOut: 'Abmelden',
    password: 'Passwort ändern',
    newPassword: 'Neues Passwort',
    save: 'Speichern',
    cancel: 'Abbrechen',
    saved: 'Geändert.',
    failed: 'Nicht geändert. Prüf das neue Passwort.',
    deleteAccount: 'Konto löschen',
    termsAcceptedOn: 'Bedingungen akzeptiert am',
    exportCsv: 'Verlauf als CSV exportieren',
  },
  nl: {
    editProfile: 'Naam en telefoon wijzigen',
    nameLabel: 'Naam',
    phoneLabel: 'Telefoon',
    saveProfile: 'Opslaan',
    savedProfile: 'Opgeslagen',
    nameMissing: 'Schrijf eerst je naam.',
    saveFailed: 'Opslaan lukte niet. Probeer het opnieuw.',
    account: 'Account',
    language: 'Taal',
    appearance: 'Weergave',
    dark: 'Donker',
    light: 'Licht',
    notifOn: 'Aan',
    notifOff: 'Uit',
    notifUnsupported: 'Niet ondersteund',
    notifDenied: 'Geweigerd',
    notifDeniedHow: 'De browser heeft de toestemming geweigerd en de app kan het niet opnieuw vragen. Wijzig het in de site-instellingen: het slotje naast het adres, Meldingen, Toestaan.',
    notifWorking: 'Bezig met aanzetten…',
    notifFailed: 'Aanzetten lukte niet. Probeer het zo opnieuw.',
    notifTurnOn: 'Zet meldingen aan zodat de gezinsmeldingen aankomen.',
    notifications: 'Meldingen',
    radar: 'Radar',
    security: 'Accountbeveiliging',
    family: 'Familie beheren',
    reports: 'Rapporten en export',
    about: 'Informatie over de app',
    signOut: 'Afmelden',
    password: 'Wachtwoord wijzigen',
    newPassword: 'Nieuw wachtwoord',
    save: 'Opslaan',
    cancel: 'Annuleren',
    saved: 'Gewijzigd.',
    failed: 'Niet gewijzigd. Controleer het nieuwe wachtwoord.',
    deleteAccount: 'Account verwijderen',
    termsAcceptedOn: 'Voorwaarden geaccepteerd op',
    exportCsv: 'Geschiedenis als CSV exporteren',
  },
};

export interface SettingsCenterProps {
  language: Language;
  theme: 'light' | 'dark';
  onTheme: (theme: 'light' | 'dark') => void;
  onLanguage: (language: Language) => void;
  profile: { full_name?: string | null; phone?: string | null; terms_accepted_at?: string | null } | null;
  email: string;
  onNotifications: () => void;
  onFamily: () => void;
  onReports: () => void;
  onAbout: () => void;
  onRadar: () => void;
  /** Called after the name or the phone is saved, so the shell can refresh it. */
  onProfileSaved?: () => void;
  onExport: () => void;
  onSignOut: () => void;
  onChangePassword: (next: string) => Promise<boolean>;
  onDeleteAccount: () => void;
}

export function SettingsCenterScreen({
  language, theme, onTheme, onLanguage, profile, email, onNotifications, onFamily, onReports, onAbout,
  onExport, onSignOut, onChangePassword, onDeleteAccount, onRadar, onProfileSaved,
}: SettingsCenterProps) {
  const t = COPY[LANG[language] ?? 'ar'];
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(profile?.full_name ?? '');
  const [draftPhone, setDraftPhone] = useState((profile as { phone?: string | null } | null)?.phone ?? '');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  // The name and the phone are the person's own, and onboarding was the only
  // place they existed. A phone matters twice over: invites are by number.
  const saveProfile = async () => {
    setProblem(null);
    setNotice(null);
    if (!draftName.trim()) {
      setProblem(t.nameMissing);
      return;
    }
    setSaving(true);
    try {
      const response = await fetch('/api/v1/profile', {
        method: 'POST',
        headers: { ...(await getAuthHeaders()), 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName: draftName.trim(), phone: draftPhone.trim() }),
      });
      if (!response.ok) {
        setProblem(t.saveFailed);
        return;
      }
      setNotice(t.savedProfile);
      setEditing(false);
      onProfileSaved?.();
    } catch {
      setProblem(t.saveFailed);
    } finally {
      setSaving(false);
    }
  };
  const rtl = isRtl(language);
  const chevronName = rtl ? 'chevron_left' : 'arrow_forward';
  // What the notifications row says about itself: the browser's own answer, not
  // a promise this screen cannot keep. Permission alone is not "on": a browser
  // can hold the permission with no subscription behind it, and then no family
  // alert ever arrives. Both are read, and the row is the control that fixes
  // either one.
  const [alerts, setAlerts] = useState<'checking' | 'on' | 'off' | 'denied' | 'unsupported' | 'insecure' | 'working' | 'failed'>('checking');
  useEffect(() => {
    let live = true;
    (async () => {
      const { pushSupport, currentSubscription } = await import('../lib/push-client');
      const support = pushSupport();
      if (support !== 'ready') {
        if (live) setAlerts(support === 'insecure' ? 'insecure' : 'unsupported');
        return;
      }
      if (typeof Notification !== 'undefined' && Notification.permission === 'denied') {
        if (live) setAlerts('denied');
        return;
      }
      const subscription = await currentSubscription();
      if (live) setAlerts(subscription ? 'on' : 'off');
    })();
    return () => {
      live = false;
    };
  }, []);

  const turnAlertsOn = async () => {
    if (alerts === 'working' || alerts === 'on') return;
    if (alerts === 'denied' || alerts === 'unsupported' || alerts === 'insecure') return;
    setAlerts('working');
    const { enableAlerts } = await import('../lib/push-client');
    const result = await enableAlerts();
    setAlerts(result === 'on' ? 'on' : result === 'denied' ? 'denied' : result === 'unsupported' ? 'unsupported' : 'failed');
  };

  const notifState =
    alerts === 'on' ? t.notifOn
      : alerts === 'denied' ? t.notifDenied
        : alerts === 'working' ? t.notifWorking
          : alerts === 'unsupported' || alerts === 'insecure' ? t.notifUnsupported
            : alerts === 'failed' ? t.notifFailed
              : t.notifOff;
  const [changing, setChanging] = useState(false);
  const [picking, setPicking] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [draft, setDraft] = useState('');
  const [note, setNote] = useState<string | null>(null);

  // A row that opens a section further down the page is not a row that opens a
  // page: the arrow promised a screen that does not exist.
  const row = (icon: ReactNode, label: string, value: string | null, onClick?: () => void, chevron = true) => (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className="flex w-full items-center gap-3 px-4 py-3 text-start disabled:cursor-default"
      style={{ borderTop: `1px solid ${C.line}` }}
    >
      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]" style={{ background: 'var(--surface-2)', color: C.ink2 }}>
        {icon}
      </span>
      <span className="min-w-0 flex-1 text-[14px]" style={{ color: C.ink }}>{label}</span>
      {value ? <span className="text-[12.5px]" style={{ color: C.ink3 }}>{value}</span> : null}
      {onClick && chevron ? <Icon name={chevronName} size={16} color={C.ink3} /> : null}
    </button>
  );

  // The date the person agreed to the terms, read back from the server. A second
  // device sees the same date, which is the whole point of keeping it there.
  const acceptedAt = (profile as { terms_accepted_at?: string | null } | null)?.terms_accepted_at ?? null;
  let acceptedOn: string | null = null;
  if (acceptedAt) {
    const when = new Date(acceptedAt);
    if (!Number.isNaN(when.getTime())) {
      try {
        acceptedOn = new Intl.DateTimeFormat(LANG[language] ?? 'ar', { dateStyle: 'medium' }).format(when);
      } catch {
        acceptedOn = when.toISOString().slice(0, 10);
      }
    }
  }

  return (
    <div className="space-y-4 pb-6" style={{ color: C.ink }}>
      <section className="flex items-center gap-3 rounded-[20px] p-4" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full text-[17px] font-semibold" style={{ background: 'rgba(61,220,151,0.14)', color: 'var(--accent)' }}>
          {(profile?.full_name ?? email ?? '?').slice(0, 1)}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[15px] font-semibold">{profile?.full_name ?? t.account}</span>
          <span className="block truncate text-[12px]" style={{ color: C.ink3 }} dir="ltr">{email}</span>
        </span>
      </section>

      {acceptedOn ? (
        <p className="-mt-1 px-1 text-[11.5px]" style={{ color: C.ink3 }}>
          {t.termsAcceptedOn} <span>{acceptedOn}</span>
        </p>
      ) : null}

      <section className="rounded-[20px] p-4" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
        <button type="button" onClick={() => setEditing((open) => !open)} className="flex w-full items-center justify-between gap-2 text-start">
          <span className="text-[14px]" style={{ color: C.ink }}>{t.editProfile}</span>
          <Icon name={editing ? 'close' : 'edit'} size={16} color={C.ink3} />
        </button>
        {editing ? (
          <div className="mt-3 space-y-2">
            <input
              value={draftName}
              onChange={(event) => setDraftName(event.target.value)}
              placeholder={t.nameLabel}
              className="w-full rounded-[12px] px-3 py-2 text-[13px] outline-none"
              style={{ background: 'var(--surface-2)', border: `1px solid ${C.line}`, color: C.ink }}
            />
            <input
              dir="ltr"
              value={draftPhone}
              onChange={(event) => setDraftPhone(event.target.value)}
              placeholder={t.phoneLabel}
              className="w-full rounded-[12px] px-3 py-2 text-[13px] outline-none"
              style={{ background: 'var(--surface-2)', border: `1px solid ${C.line}`, color: C.ink }}
            />
            <button
              type="button"
              onClick={() => void saveProfile()}
              disabled={saving}
              className="w-full rounded-[12px] py-2 text-[13px] font-medium"
              style={{ background: 'var(--accent)', color: 'var(--on-accent, #fff)', opacity: saving ? 0.6 : 1 }}
            >
              {t.saveProfile}
            </button>
          </div>
        ) : null}
        {problem ? <p className="mt-1 text-[11.5px]" style={{ color: 'var(--danger-ink)' }}>{problem}</p> : null}
        {notice ? <p className="mt-1 text-[11.5px]" style={{ color: 'var(--accent)' }}>{notice}</p> : null}
      </section>

      <section className="overflow-hidden rounded-[20px]" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
        {row(<Icon name="language" size={15} color={C.ink2} />, t.language, LANGUAGES.find((item) => item.id === language)?.label ?? 'العربية', () => setPicking((open) => !open))}
        {/* Two choices, both on screen: a row that silently rotates between two
            states is a row nobody presses twice. */}
        <div className="flex w-full items-center gap-3 px-4 py-3" style={{ borderTop: `1px solid ${C.line}` }}>
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]" style={{ background: 'var(--surface-2)', color: C.ink2 }}>
            <Icon name={theme === 'dark' ? 'dark_mode' : 'light_mode'} size={15} />
          </span>
          <span className="min-w-0 flex-1 text-[14px]" style={{ color: C.ink }}>{t.appearance}</span>
          <span className="inline-flex overflow-hidden" style={{ borderRadius: 10, border: `1px solid ${C.line}` }}>
            {(['light', 'dark'] as const).map((option) => {
              const on = theme === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => { if (!on) onTheme(option); }}
                  aria-pressed={on}
                  className="px-2.5 py-1 text-[12px]"
                  style={{ background: on ? 'rgba(61,220,151,0.16)' : 'transparent', color: on ? 'var(--accent)' : C.ink3, fontWeight: on ? 600 : 400 }}
                >
                  {option === 'dark' ? t.dark : t.light}
                </button>
              );
            })}
          </span>
        </div>
        {row(
          <Icon name="notifications" size={15} color={C.ink2} />,
          t.notifications,
          notifState,
          alerts === 'denied' || alerts === 'unsupported' || alerts === 'insecure' || alerts === 'working' || alerts === 'on'
            ? () => setAlerts((current) => (current === 'denied' ? 'denied' : current))
            : () => void turnAlertsOn(),
        )}
        {alerts === 'denied' ? (
          <p className="px-4 pb-3 text-[11.5px] leading-relaxed" style={{ color: C.ink3 }}>{t.notifDeniedHow}</p>
        ) : null}
        {alerts === 'off' || alerts === 'failed' ? (
          <p className="px-4 pb-3 text-[11.5px] leading-relaxed" style={{ color: C.ink3 }}>{t.notifTurnOn}</p>
        ) : null}
        {row(<Icon name="lock" size={15} color={C.ink2} />, t.security, null, () => setChanging((open) => !open))}
        {row(<Icon name="radar" size={15} color={C.ink2} />, t.radar, null, onRadar)}
        {row(<Icon name="group" size={15} color={C.ink2} />, t.family, null, onFamily)}
        {row(<Icon name="trending_up" size={15} color={C.ink2} />, t.reports, null, () => setExporting((open) => !open))}
        {row(<Icon name="info" size={15} color={C.ink2} />, t.about, null, onAbout)}
      </section>

      {picking ? (
        <section className="overflow-hidden rounded-[20px]" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
          {LANGUAGES.map((item, index) => (
            <button
              key={item.id}
              type="button"
              onClick={() => { onLanguage(item.id); setPicking(false); }}
              className="flex w-full items-center justify-between px-4 py-3 text-[14px]"
              style={{ borderTop: index === 0 ? 'none' : `1px solid ${C.line}`, color: item.id === language ? 'var(--accent)' : C.ink }}
            >
              {item.label}
              {item.id === language ? <span aria-hidden>✓</span> : null}
            </button>
          ))}
        </section>
      ) : null}

      {exporting ? (
        <section className="space-y-2 rounded-[20px] p-4" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
          <button type="button" onClick={onReports} className="w-full rounded-[12px] py-2.5 text-[14px] font-semibold" style={{ background: 'var(--accent)', color: '#0E1211' }}>
            {t.reports}
          </button>
          <button type="button" onClick={onExport} className="w-full rounded-[12px] py-2.5 text-[13.5px]" style={{ border: `1px solid ${C.line}`, color: C.ink2 }}>
            {t.exportCsv}
          </button>
        </section>
      ) : null}

      {changing ? (
        <section className="space-y-2 rounded-[20px] p-4" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
          <p className="text-[13px] font-semibold">{t.security}</p>
          <input
            type="password"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={t.newPassword}
            className="w-full rounded-[12px] px-3 py-2.5 text-[14px] outline-none"
            style={{ background: 'var(--surface-2)', border: `1px solid ${C.line}`, color: C.ink }}
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={async () => {
                const ok = await onChangePassword(draft);
                setNote(ok ? t.saved : t.failed);
                if (ok) setDraft('');
              }}
              className="flex-1 rounded-[12px] py-2.5 text-[14px] font-semibold"
              style={{ background: 'var(--accent)', color: '#0E1211' }}
            >
              {t.save}
            </button>
            <button type="button" onClick={() => setChanging(false)} className="rounded-[12px] px-4 py-2.5 text-[14px]" style={{ border: `1px solid ${C.line}`, color: C.ink2 }}>
              {t.cancel}
            </button>
          </div>
          <button type="button" onClick={onDeleteAccount} className="w-full rounded-[12px] py-2.5 text-[13px]" style={{ border: `1px solid rgba(255,122,107,0.35)`, color: C.danger }}>
            {t.deleteAccount}
          </button>
          {note ? <p className="text-[12px]" style={{ color: note === t.saved ? 'var(--accent)' : C.danger }}>{note}</p> : null}
        </section>
      ) : null}

      <button
        type="button"
        onClick={onSignOut}
        className="flex w-full items-center justify-center gap-2 rounded-[20px] py-3 text-[14.5px] font-semibold"
        style={{ border: `1px solid rgba(255,122,107,0.45)`, color: C.danger, background: 'rgba(255,122,107,0.06)' }}
      >
        <Icon name="logout" size={16} aria-hidden="true" />
        {t.signOut}
      </button>
    </div>
  );
}
