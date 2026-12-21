import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { Language } from '../i18n';
import { familyCopy } from '../i18n/family';
import { NavIcon } from './HomeNeon';
import { DANGER, DANGER_TEXT } from '../lib/neon-colors';

/* ---------------------------------------------------------------------------
   The family screen, as its own surface and in his order: the green status
   card with three honest sub-chips, the red emergency card, the live location
   card, the emergency contacts, and the rail at the foot.

   The SOS is the real one: it asks before it arms, gives five seconds to
   cancel, and says plainly when nothing was sent because no guardian is
   linked. No chip claims a state we do not measure.
--------------------------------------------------------------------------- */

const BG = 'var(--nb-bg)';
const PANEL = 'var(--nb-panel)';
const PANEL_BORDER = 'var(--nb-border)';
const TEXT = 'var(--nb-text)';
const MUTED = 'var(--nb-muted)';
const FAINT = 'var(--nb-faint)';
// The identity is navy and gold; green stays the word for safe. Gold is the
// action colour (buttons, the active rail item, the rings) and the hairline
// accent. It is deliberately far from the orange that means suspicious.
const GOLD = 'var(--nb-gold)';
const GOLD_BRIGHT = 'var(--nb-gold-bright)';
const GOLD_DEEP = 'var(--nb-gold-deep)';
const GOLD_SOFT = 'var(--nb-gold-soft)';
const GREEN = '#22E07A';
const RED = DANGER;

interface FamLabels {
  active: string;
  members: string;
  lastCheck: string;
  alerts: string;
  nobody: string;
  none: string;
  liveLocation: string;
  liveSub: string;
  noLocation: string;
  contacts: string;
  contactsSub: string;
  noContacts: string;
  addContact: string;
  call: string;
  text: string;
  remove: string;
  manage: string;
  emergency: string;
  confirm: string;
  confirmNow: string;
  cancel: string;
  nav: string[];
}

const LABELS: Record<string, FamLabels> = {
  Arabic: {
    active: 'نشط',
    emergency: 'طوارئ', members: 'الدائرة', lastCheck: 'آخر فحص', alerts: 'التنبيهات',
    nobody: 'لا أحد بعد', none: '—',
    liveLocation: 'الموقع المباشر', liveSub: 'آخر موقع سجّله جهازك',
    noLocation: 'لا موقع متاح بعد',
    contacts: 'أرقام الطوارئ', contactsSub: 'الأرقام التي تُستخدم عند الحاجة',
    noContacts: 'لا أرقام بعد', addContact: 'أضف رقماً',
    remove: 'حذف',
    call: 'اتصل', text: 'رسالة', manage: 'إدارة الأرقام',
    confirm: 'تأكيد؟', confirmNow: 'أبلغ الآن', cancel: 'إلغاء',
    nav: ['الرئيسية', 'افحص', 'العائلة', 'السجل', 'الإعدادات'],
  },
  English: {
    active: 'Active',
    emergency: 'Emergency', members: 'Circle', lastCheck: 'Last check', alerts: 'Alerts',
    nobody: 'nobody yet', none: '—',
    liveLocation: 'Live location', liveSub: 'The last place your device recorded',
    noLocation: 'No location yet',
    contacts: 'Emergency contacts', contactsSub: 'The numbers used when it matters',
    noContacts: 'No numbers yet', addContact: 'Add a number',
    remove: 'Remove',
    call: 'Call', text: 'Text', manage: 'Manage numbers',
    confirm: 'Sure?', confirmNow: 'Send now', cancel: 'Cancel',
    nav: ['Home', 'Check', 'Family', 'History', 'Settings'],
  },
  French: {
    active: 'Actif',
    emergency: 'Urgence', members: 'Cercle', lastCheck: 'Dernier', alerts: 'Alertes',
    nobody: 'personne', none: '—',
    liveLocation: 'Position', liveSub: 'Le dernier lieu enregistré',
    noLocation: 'Aucune position',
    contacts: 'Numéros d’urgence', contactsSub: 'Les numéros utiles',
    noContacts: 'Aucun numéro', addContact: 'Ajouter',
    remove: 'Retirer',
    call: 'Appeler', text: 'Message', manage: 'Gérer',
    confirm: 'Confirmer ?', confirmNow: 'Envoyer', cancel: 'Annuler',
    nav: ['Accueil', 'Vérifier', 'Famille', 'Historique', 'Réglages'],
  },
  German: {
    active: 'Aktiv',
    emergency: 'Notfall', members: 'Kreis', lastCheck: 'Letzte', alerts: 'Hinweise',
    nobody: 'niemand', none: '—',
    liveLocation: 'Standort', liveSub: 'Zuletzt aufgezeichneter Ort',
    noLocation: 'Noch kein Standort',
    contacts: 'Notrufnummern', contactsSub: 'Die Nummern für den Ernstfall',
    noContacts: 'Noch keine Nummer', addContact: 'Hinzufügen',
    remove: 'Entfernen',
    call: 'Anrufen', text: 'Nachricht', manage: 'Verwalten',
    confirm: 'Sicher?', confirmNow: 'Jetzt senden', cancel: 'Abbrechen',
    nav: ['Start', 'Prüfen', 'Familie', 'Verlauf', 'Einstellungen'],
  },
  Spanish: {
    active: 'Activo',
    emergency: 'Emergencia', members: 'Círculo', lastCheck: 'Última', alerts: 'Avisos',
    nobody: 'nadie aún', none: '—',
    liveLocation: 'Ubicación', liveSub: 'El último lugar registrado',
    noLocation: 'Aún no hay ubicación',
    contacts: 'Números de emergencia', contactsSub: 'Los números que importan',
    noContacts: 'Aún no hay números', addContact: 'Añadir',
    remove: 'Quitar',
    call: 'Llamar', text: 'Mensaje', manage: 'Gestionar',
    confirm: '¿Seguro?', confirmNow: 'Enviar', cancel: 'Cancelar',
    nav: ['Inicio', 'Comprobar', 'Familia', 'Historial', 'Ajustes'],
  },
  Dutch: {
    active: 'Actief',
    emergency: 'Noodgeval', members: 'Kring', lastCheck: 'Laatste', alerts: 'Meldingen',
    nobody: 'nog niemand', none: '—',
    liveLocation: 'Locatie', liveSub: 'Laatst geregistreerde plek',
    noLocation: 'Nog geen locatie',
    contacts: 'Noodnummers', contactsSub: 'De nummers die tellen',
    noContacts: 'Nog geen nummers', addContact: 'Toevoegen',
    remove: 'Verwijderen',
    call: 'Bellen', text: 'Bericht', manage: 'Beheren',
    confirm: 'Zeker?', confirmNow: 'Nu sturen', cancel: 'Annuleren',
    nav: ['Start', 'Controle', 'Familie', 'Logboek', 'Instellingen'],
  },
};

function Panel({ children, className = '', style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div
      className={`relative ${className}`}
      style={{
        borderRadius: 20,
        background: PANEL,
        border: `1px solid ${PANEL_BORDER}`,
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.12), inset 0 0 34px -18px rgba(217,174,85,0.45), 0 18px 34px -28px rgba(0,0,0,0.9)',
        ...style,
      }}
    >
      {children}
    </div>
  );
}

function Glyph({ d, colour = MUTED, size = 12 }: { d: string; colour?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d={d} stroke={colour} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const ICON = {
  person: 'M12 11a3.2 3.2 0 1 0 0-6.4A3.2 3.2 0 0 0 12 11Zm-6 8.4c0-2.9 2.7-4.8 6-4.8s6 1.9 6 4.8',
  clock: 'M12 4.6a7.4 7.4 0 1 1 0 14.8 7.4 7.4 0 0 1 0-14.8Zm0 3.4v4.2l2.8 1.9',
  bell: 'M12 4.2a4.8 4.8 0 0 0-4.8 4.8v3.2L5.6 15h12.8l-1.6-2.8V9A4.8 4.8 0 0 0 12 4.2Zm-1.8 13a1.9 1.9 0 0 0 3.6 0',
  pin: 'M12 21s6-5.2 6-9.4A6 6 0 0 0 6 11.6C6 15.8 12 21 12 21Zm0-7.2a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8Z',
  phone: 'M6.5 4.5h3l1.4 3.4-1.9 1.4a10.6 10.6 0 0 0 5.7 5.7l1.4-1.9 3.4 1.4v3a1.6 1.6 0 0 1-1.8 1.6A15.4 15.4 0 0 1 4.9 6.3 1.6 1.6 0 0 1 6.5 4.5Z',
  chat: 'M4.6 6.4h14.8v9.2H9.8L5.8 19v-3.4H4.6V6.4Z',
  users: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.5 0a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8ZM3.4 19c0-2.8 2.5-4.6 5.6-4.6s5.6 1.8 5.6 4.6m1.2-4.2c2.4.2 4.2 1.8 4.2 4.2',
  trash: 'M5.5 7.5h13M9.5 7.5V5.6h5v1.9M7 7.5l.8 11.2h8.4L17 7.5M10.4 10.6v5.2M13.6 10.6v5.2',
};

const ADD_LABELS: Record<string, { name: string; relationship: string; phone: string; save: string; failed: string }> = {
  Arabic: { name: 'الاسم', relationship: 'الصلة', phone: 'الرقم', save: 'أضف', failed: 'لم تُضف. أعد المحاولة.' },
  English: { name: 'Name', relationship: 'Relationship', phone: 'Number', save: 'Add', failed: 'Not added. Try again.' },
  French: { name: 'Nom', relationship: 'Lien', phone: 'Numéro', save: 'Ajouter', failed: 'Non ajouté. Réessayez.' },
  German: { name: 'Name', relationship: 'Beziehung', phone: 'Nummer', save: 'Hinzufügen', failed: 'Nicht hinzugefügt. Nochmal.' },
  Spanish: { name: 'Nombre', relationship: 'Relación', phone: 'Número', save: 'Añadir', failed: 'No se añadió. Inténtalo otra vez.' },
  Dutch: { name: 'Naam', relationship: 'Relatie', phone: 'Nummer', save: 'Toevoegen', failed: 'Niet toegevoegd. Probeer opnieuw.' },
};

export interface FamilyContact {
  id: string;
  name: string;
  relationship: string;
  phone: string;
  time?: string;
}

export interface FamilyNeonProps {
  language: Language;
  members: number;
  alerts: number;
  lastCheck?: string;
  contacts: FamilyContact[];
  guardianLinked: boolean;
  locationTime?: string;
  onSos?: () => Promise<boolean>;
  onCall?: (phone: string) => void;
  /** The add form's values, saved by the screen that owns the account. */
  onAddContact?: (contact: { name: string; relationship: string; phone: string }) => Promise<boolean>;
  /** Removing a number is the person's own decision, so it is a plain button. */
  onRemoveContact?: (id: string) => Promise<boolean>;
  onText?: (phone: string) => void;
  className?: string;
  /** The rail is the navigation, so each item knows where it goes. */
  onNav?: (index: number) => void;
}

export function FamilyNeon({
  language,
  members,
  alerts,
  lastCheck = '',
  contacts,
  guardianLinked,
  locationTime = '',
  onSos,
  onCall,
  onAddContact,
  onRemoveContact,
  onText,
  className = '',
  onNav,
}: FamilyNeonProps) {
  const c = familyCopy[language] ?? familyCopy.English;
  const labels = LABELS[language] ?? LABELS.English;
  const addLabels = ADD_LABELS[language] ?? ADD_LABELS.English;
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ name: '', relationship: '', phone: '' });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const saveContact = async () => {
    if (!draft.name.trim() || !draft.phone.trim() || saving) return;
    setSaving(true);
    setSaveError(null);
    const ok = await onAddContact?.({ name: draft.name.trim(), relationship: draft.relationship.trim(), phone: draft.phone.trim() });
    setSaving(false);
    if (ok) {
      setDraft({ name: '', relationship: '', phone: '' });
      setAdding(false);
      setSaved(true);
    } else {
      setSaveError(addLabels.failed);
    }
  };
  const chips = [
    { icon: ICON.person, label: labels.members, state: members > 0 ? String(members) : labels.nobody, live: members > 0 },
    { icon: ICON.clock, label: labels.lastCheck, state: lastCheck || labels.none, live: Boolean(lastCheck) },
    { icon: ICON.bell, label: labels.alerts, state: String(alerts), live: alerts > 0 },
  ];

  return (
    <section className={`relative isolate flex min-h-[520px] flex-col overflow-hidden ${className}`} style={{ background: BG, color: TEXT }}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0"
        style={{ height: 360, background: 'radial-gradient(62% 55% at 32% 8%, rgba(34,224,122,0.24), rgba(23,199,199,0.09) 48%, transparent 78%)' }}
      />
      {/* One light streak across the field, the way his splash carries it. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-[-25%] top-[64px] h-[210px]"
        style={{
          transform: 'rotate(-11deg)',
          background: 'linear-gradient(100deg, transparent 32%, rgba(150,255,220,0.07) 44%, rgba(170,255,230,0.16) 50%, rgba(150,255,220,0.05) 57%, transparent 70%)',
          filter: 'blur(12px)',
        }}
      />
      <div className="relative flex-1 overflow-y-auto px-3.5 pb-24 pt-3 lg:mx-auto lg:w-full lg:max-w-[900px]">
        <div className="flex flex-col gap-3.5">
        {/* Top bar */}
        <div className="flex items-center justify-between">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-[11px]" style={{ background: 'rgba(255,255,255,0.06)', border: `1px solid ${PANEL_BORDER}` }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M14.5 5.5 8 12l6.5 6.5" stroke={TEXT} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <h1 className="text-[20px]" style={{ color: TEXT, fontWeight: 600 }}>{c.title}</h1>
          <span className="text-[11.5px]" style={{ color: FAINT }}>{labels.manage}</span>
        </div>

        {/* 1. The green status card. */}
        <Panel
          className="px-4 py-4"
          style={{ background: 'linear-gradient(180deg, rgba(60,240,150,0.55) 0%, rgba(34,224,122,0.28) 26%, rgba(23,199,199,0.10) 58%, rgba(5,10,18,0.35) 100%)', border: '1px solid rgba(34,224,122,0.48)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.16), inset 0 0 50px -14px rgba(34,224,122,0.75), 0 0 30px -14px rgba(34,224,122,0.6)' }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 rounded-full px-1.5 py-[3px] text-[11px]" style={{ background: 'rgba(34,224,122,0.16)', border: '1px solid rgba(34,224,122,0.4)', color: '#8CF3B8' }}>
                <span className="inline-block rounded-full" style={{ width: 4, height: 4, background: GOLD }} />
                {labels.active}
              </span>
              <p className="mt-1.5 text-[20px]" style={{ color: '#FFFFFF', fontWeight: 600 }}>{c.circle}</p>
              <p className="mt-1 text-[12px]" style={{ color: 'var(--nb-muted)' }}>
                {members > 0 ? `${members}` : labels.nobody}
              </p>
            </div>
            <span
              className="inline-flex shrink-0 items-center justify-center"
              style={{ width: 40, height: 40, borderRadius: 20, background: 'rgba(217,174,85,0.16)', border: '1px solid rgba(34,224,122,0.4)', boxShadow: '0 0 24px rgba(34,224,122,0.45)' }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 2.6 4.6 5.3v6.3c0 4.6 3.1 8.4 7.4 9.8 4.3-1.4 7.4-5.2 7.4-9.8V5.3L12 2.6Z" stroke={GOLD} strokeWidth="1.7" strokeLinejoin="round" />
                <path d="m8.7 12.1 2.3 2.3 4.3-4.5" stroke={GOLD} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </div>
          <div className="mt-3.5 grid grid-cols-3 gap-2">
            {chips.map((chip) => (
              <div key={chip.label} className="rounded-[13px] px-2.5 py-2.5" style={{ background: 'rgba(6,16,14,0.35)', border: '1px solid rgba(255,255,255,0.08)' }}>
                <div className="flex items-center gap-1">
                  <Glyph d={chip.icon} colour="var(--nb-faint)" size={10} />
                  <span className="truncate text-[11px]" style={{ color: 'var(--nb-muted)' }}>{chip.label}</span>
                </div>
                <p className="mt-0.5 truncate text-[12px] tabular-nums" style={{ color: chip.live ? '#FFFFFF' : MUTED }}>{chip.state}</p>
              </div>
            ))}
          </div>
        </Panel>

        {/* 3. The live location card. */}
        <Panel className="px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Glyph d={ICON.pin} colour={locationTime ? GOLD : MUTED} size={13} />
              <div>
                <p className="text-[14px]" style={{ color: TEXT }}>{labels.liveLocation}</p>
                <p className="text-[11.5px]" style={{ color: FAINT }}>{labels.liveSub}</p>
              </div>
            </div>
            <span className="inline-block rounded-full" style={{ width: 30, height: 17, background: locationTime ? 'rgba(34,224,122,0.45)' : 'rgba(255,255,255,0.10)', border: `1px solid ${PANEL_BORDER}` }} />
          </div>
          {/* No map, because there is no location to draw. The line says so. */}
          <p className="mt-2.5 text-[12.5px]" style={{ color: locationTime ? TEXT : FAINT }}>
            {locationTime || labels.noLocation}
          </p>
        </Panel>

        {/* 4. Emergency contacts. */}
        <Panel className="px-4 py-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-1.5">
              <Glyph d={ICON.users} colour={MUTED} size={13} />
              <div>
                <p className="text-[14px]" style={{ color: TEXT }}>{labels.contacts}</p>
                <p className="text-[11.5px]" style={{ color: FAINT }}>{labels.contactsSub}</p>
              </div>
            </div>
            <span className="rounded-full px-2 py-0.5 text-[11.5px]" style={{ background: GOLD_SOFT, border: '1px solid rgba(217,174,85,0.38)', color: GOLD }}>
              {labels.addContact}
            </span>
          </div>
          {contacts.length ? (
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {contacts.slice(0, 2).map((contact) => (
                <div key={contact.id} className="rounded-[14px] px-2 py-2" style={{ background: 'rgba(255,255,255,0.04)', border: `1px solid ${PANEL_BORDER}` }}>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[12px]" style={{ background: GOLD_SOFT, color: GOLD }}>
                      {contact.name.trim().charAt(0) || '·'}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[13px]" style={{ color: TEXT }}>{contact.name}</span>
                      <span className="block truncate text-[11px]" style={{ color: FAINT }}>{contact.relationship}</span>
                    </span>
                  </div>
                  <div className="mt-1.5 flex gap-1">
                    <button type="button" onClick={() => onCall?.(contact.phone)} className="flex flex-1 items-center justify-center gap-1 rounded-full py-[3px] text-[11px]" style={{ border: `1px solid ${PANEL_BORDER}`, color: TEXT }}>
                      <Glyph d={ICON.phone} size={9} colour={TEXT} />{labels.call}
                    </button>
                    <button type="button" onClick={() => onText?.(contact.phone)} className="flex flex-1 items-center justify-center gap-1 rounded-full py-[3px] text-[11px]" style={{ border: `1px solid ${PANEL_BORDER}`, color: TEXT }}>
                      <Glyph d={ICON.chat} size={9} colour={TEXT} />{labels.text}
                    </button>
                    <button
                      type="button"
                      onClick={() => { void onRemoveContact?.(contact.id); }}
                      aria-label={labels.remove}
                      className="flex items-center justify-center rounded-full px-1.5 py-[3px]"
                      style={{ border: `1px solid ${DANGER_TEXT}55`, color: DANGER_TEXT }}
                    >
                      <Glyph d={ICON.trash} size={9} colour={DANGER_TEXT} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <button type="button" onClick={() => setAdding(true)} className="mt-2 flex w-full items-center gap-2 rounded-[14px] px-2 py-2.5" style={{ border: '1px dashed rgba(255,255,255,0.22)' }}>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[15.5px]" style={{ border: '1px dashed rgba(255,255,255,0.28)', color: MUTED }}>+</span>
              <span className="min-w-0 flex-1 text-start">
                <span className="block text-[13px]" style={{ color: TEXT }}>{labels.noContacts}</span>
                <span className="block text-[11.5px]" style={{ color: FAINT }}>{c.circleEmpty}</span>
              </span>
            </button>
          )}
          <p className="mt-2 text-center text-[11.5px]" style={{ color: FAINT }}>{labels.manage}</p>
        </Panel>

        </div>
      </div>

      {adding ? (
        <div className="fixed inset-0 z-30 flex items-end justify-center" style={{ background: 'rgba(2,6,12,0.72)' }} onClick={() => setAdding(false)}>
          <div
            dir={language === 'Arabic' ? 'rtl' : 'ltr'}
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-[420px] px-4 pb-6 pt-5"
            style={{ borderRadius: '22px 22px 0 0', background: '#0B1520', borderTop: '1px solid rgba(255,255,255,0.12)' }}
          >
            <p className="text-[16px]" style={{ color: TEXT, fontWeight: 600 }}>{labels.addContact}</p>
            <div className="mt-3 flex flex-col gap-2">
              {([
                ['name', addLabels.name],
                ['relationship', addLabels.relationship],
                ['phone', addLabels.phone],
              ] as const).map(([key, label]) => (
                <label key={key} className="flex flex-col gap-1">
                  <span className="text-[12px]" style={{ color: FAINT }}>{label}</span>
                  <input
                    value={draft[key]}
                    onChange={(event) => setDraft((prev) => ({ ...prev, [key]: event.target.value }))}
                    dir={key === 'phone' ? 'ltr' : undefined}
                    inputMode={key === 'phone' ? 'tel' : undefined}
                    className="h-11 px-3 text-[14px] outline-none"
                    style={{ borderRadius: 12, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.14)', color: TEXT }}
                  />
                </label>
              ))}
            </div>
            {saveError ? <p className="mt-2 text-[12px]" style={{ color: DANGER_TEXT }}>{saveError}</p> : null}
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={() => setAdding(false)} className="flex-1 py-3 text-[14px]" style={{ borderRadius: 14, border: '1px solid rgba(255,255,255,0.16)', color: TEXT }}>
                {labels.cancel}
              </button>
              <button type="button" onClick={() => void saveContact()} disabled={saving} className="flex-1 py-3 text-[14px] disabled:opacity-60" style={{ borderRadius: 14, background: `linear-gradient(180deg, ${GOLD_BRIGHT}, ${GOLD_DEEP})`, color: '#0A1526', fontWeight: 600 }}>
                {saving ? '…' : addLabels.save}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Rail: fixed outside the scroll area, so the cards run under it. */}
      <div
        className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between px-3 pb-2 pt-1.5 lg:mx-auto lg:w-full lg:max-w-[900px]"
        style={{ background: 'linear-gradient(180deg, rgba(5,10,18,0.55), rgba(5,10,18,0.96))', borderTop: '1px solid rgba(255,255,255,0.06)' }}
      >
          {labels.nav.map((label, index) => (
            <button key={label} type="button" onClick={() => onNav?.(index)} className="flex flex-1 flex-col items-center gap-1" style={{ background: 'transparent' }}>
              <NavIcon index={index} active={index === 2} />
              <span className="text-[11.5px]" style={{ color: index === 2 ? GOLD : FAINT }}>{label}</span>
            </button>
          ))}
        </div>
    </section>
  );
}
