import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { Language } from '../i18n';
import { familyCopy } from '../i18n/family';
import { NavIcon } from './HomeNeon';
import { DANGER } from '../lib/neon-colors';

/* ---------------------------------------------------------------------------
   The family screen, as its own surface and in his order: the green status
   card with three honest sub-chips, the red emergency card, the live location
   card, the emergency contacts, and the rail at the foot.

   The SOS is the real one: it asks before it arms, gives five seconds to
   cancel, and says plainly when nothing was sent because no guardian is
   linked. No chip claims a state we do not measure.
--------------------------------------------------------------------------- */

const BG = '#050A12';
const PANEL = 'rgba(255,255,255,0.07)';
const PANEL_BORDER = 'rgba(255,255,255,0.16)';
const TEXT = '#EAF2F2';
const MUTED = 'rgba(234,242,242,0.72)';
const FAINT = 'rgba(234,242,242,0.52)';
const GREEN = '#22E07A';
const TEAL = '#17C7C7';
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
    call: 'اتصل', text: 'رسالة', manage: 'إدارة الأرقام',
    confirm: 'تأكيد؟', confirmNow: 'أبلغ الآن', cancel: 'إلغاء',
    nav: ['الرئيسية', 'افحص', 'العائلة', 'السجل', 'الرادار', 'الإعدادات'],
  },
  English: {
    active: 'Active',
    emergency: 'Emergency', members: 'Circle', lastCheck: 'Last check', alerts: 'Alerts',
    nobody: 'nobody yet', none: '—',
    liveLocation: 'Live location', liveSub: 'The last place your device recorded',
    noLocation: 'No location yet',
    contacts: 'Emergency contacts', contactsSub: 'The numbers used when it matters',
    noContacts: 'No numbers yet', addContact: 'Add a number',
    call: 'Call', text: 'Text', manage: 'Manage numbers',
    confirm: 'Sure?', confirmNow: 'Send now', cancel: 'Cancel',
    nav: ['Home', 'Check', 'Family', 'History', 'Radar', 'Settings'],
  },
  French: {
    active: 'Actif',
    emergency: 'Urgence', members: 'Cercle', lastCheck: 'Dernier', alerts: 'Alertes',
    nobody: 'personne', none: '—',
    liveLocation: 'Position', liveSub: 'Le dernier lieu enregistré',
    noLocation: 'Aucune position',
    contacts: 'Numéros d’urgence', contactsSub: 'Les numéros utiles',
    noContacts: 'Aucun numéro', addContact: 'Ajouter',
    call: 'Appeler', text: 'Message', manage: 'Gérer',
    confirm: 'Confirmer ?', confirmNow: 'Envoyer', cancel: 'Annuler',
    nav: ['Accueil', 'Vérifier', 'Famille', 'Historique', 'Radar', 'Réglages'],
  },
  German: {
    active: 'Aktiv',
    emergency: 'Notfall', members: 'Kreis', lastCheck: 'Letzte', alerts: 'Hinweise',
    nobody: 'niemand', none: '—',
    liveLocation: 'Standort', liveSub: 'Zuletzt aufgezeichneter Ort',
    noLocation: 'Noch kein Standort',
    contacts: 'Notrufnummern', contactsSub: 'Die Nummern für den Ernstfall',
    noContacts: 'Noch keine Nummer', addContact: 'Hinzufügen',
    call: 'Anrufen', text: 'Nachricht', manage: 'Verwalten',
    confirm: 'Sicher?', confirmNow: 'Jetzt senden', cancel: 'Abbrechen',
    nav: ['Start', 'Prüfen', 'Familie', 'Verlauf', 'Radar', 'Einstellungen'],
  },
  Spanish: {
    active: 'Activo',
    emergency: 'Emergencia', members: 'Círculo', lastCheck: 'Última', alerts: 'Avisos',
    nobody: 'nadie aún', none: '—',
    liveLocation: 'Ubicación', liveSub: 'El último lugar registrado',
    noLocation: 'Aún no hay ubicación',
    contacts: 'Números de emergencia', contactsSub: 'Los números que importan',
    noContacts: 'Aún no hay números', addContact: 'Añadir',
    call: 'Llamar', text: 'Mensaje', manage: 'Gestionar',
    confirm: '¿Seguro?', confirmNow: 'Enviar', cancel: 'Cancelar',
    nav: ['Inicio', 'Comprobar', 'Familia', 'Historial', 'Radar', 'Ajustes'],
  },
  Dutch: {
    active: 'Actief',
    emergency: 'Noodgeval', members: 'Kring', lastCheck: 'Laatste', alerts: 'Meldingen',
    nobody: 'nog niemand', none: '—',
    liveLocation: 'Locatie', liveSub: 'Laatst geregistreerde plek',
    noLocation: 'Nog geen locatie',
    contacts: 'Noodnummers', contactsSub: 'De nummers die tellen',
    noContacts: 'Nog geen nummers', addContact: 'Toevoegen',
    call: 'Bellen', text: 'Bericht', manage: 'Beheren',
    confirm: 'Zeker?', confirmNow: 'Nu sturen', cancel: 'Annuleren',
    nav: ['Start', 'Controle', 'Familie', 'Logboek', 'Radar', 'Instellingen'],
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
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.12), inset 0 0 34px -18px rgba(34,224,122,0.55), 0 18px 34px -28px rgba(0,0,0,0.9)',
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
  onAddContact?: () => void;
  className?: string;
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
  className = '',
}: FamilyNeonProps) {
  const c = familyCopy[language] ?? familyCopy.English;
  const labels = LABELS[language] ?? LABELS.English;
  const [sos, setSos] = useState<'idle' | 'confirm' | 'counting' | 'sent' | 'failed'>('idle');
  const [count, setCount] = useState(5);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (sos !== 'counting') return;
    if (count === 0) {
      setSos('idle');
      const run = async () => {
        if (!guardianLinked || !onSos) { setSos('failed'); return; }
        try {
          const ok = await onSos();
          setSos(ok ? 'sent' : 'failed');
        } catch {
          setSos('failed');
        }
      };
      void run();
      return;
    }
    timerRef.current = setTimeout(() => setCount((n) => n - 1), 1000);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [sos, count, guardianLinked, onSos]);

  const arm = () => setSos('confirm');
  const fire = () => { setCount(5); setSos('counting'); };
  const reset = () => { if (timerRef.current) clearTimeout(timerRef.current); setSos('idle'); setCount(5); };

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
      <div className="relative flex-1 overflow-y-auto px-3.5 pb-5 pt-3">
        <div className="flex flex-col gap-3.5">
        {/* Top bar */}
        <div className="flex items-center justify-between">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-[11px]" style={{ background: 'rgba(255,255,255,0.06)', border: `1px solid ${PANEL_BORDER}` }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M14.5 5.5 8 12l6.5 6.5" stroke={TEXT} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <h1 className="text-[18px]" style={{ color: TEXT, fontWeight: 600 }}>{c.title}</h1>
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
                <span className="inline-block rounded-full" style={{ width: 4, height: 4, background: GREEN }} />
                {labels.active}
              </span>
              <p className="mt-1.5 text-[18px]" style={{ color: '#FFFFFF', fontWeight: 600 }}>{c.circle}</p>
              <p className="mt-1 text-[12px]" style={{ color: 'rgba(234,242,242,0.78)' }}>
                {members > 0 ? `${members}` : labels.nobody}
              </p>
            </div>
            <span
              className="inline-flex shrink-0 items-center justify-center"
              style={{ width: 40, height: 40, borderRadius: 20, background: 'rgba(34,224,122,0.14)', border: '1px solid rgba(34,224,122,0.4)', boxShadow: '0 0 24px rgba(34,224,122,0.45)' }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 2.6 4.6 5.3v6.3c0 4.6 3.1 8.4 7.4 9.8 4.3-1.4 7.4-5.2 7.4-9.8V5.3L12 2.6Z" stroke={GREEN} strokeWidth="1.7" strokeLinejoin="round" />
                <path d="m8.7 12.1 2.3 2.3 4.3-4.5" stroke={GREEN} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </div>
          <div className="mt-3.5 grid grid-cols-3 gap-2">
            {chips.map((chip) => (
              <div key={chip.label} className="rounded-[13px] px-2.5 py-2.5" style={{ background: 'rgba(6,16,14,0.35)', border: '1px solid rgba(255,255,255,0.08)' }}>
                <div className="flex items-center gap-1">
                  <Glyph d={chip.icon} colour="rgba(234,242,242,0.45)" size={10} />
                  <span className="truncate text-[11px]" style={{ color: 'rgba(234,242,242,0.66)' }}>{chip.label}</span>
                </div>
                <p className="mt-0.5 truncate text-[12px] tabular-nums" style={{ color: chip.live ? '#FFFFFF' : MUTED }}>{chip.state}</p>
              </div>
            ))}
          </div>
        </Panel>

        {/* 2. The red emergency card: it asks, then counts, then reports. */}
        <div
          className="relative px-3.5 py-3"
          style={{
            borderRadius: 20,
            background: 'linear-gradient(150deg, rgba(225,29,46,0.34), rgba(110,8,18,0.5))',
            border: '1px solid rgba(225,29,46,0.45)',
            boxShadow: '0 0 36px -8px rgba(225,29,46,0.6), inset 0 1px 0 rgba(255,255,255,0.10)',
          }}
        >
          <div className="flex flex-col items-center gap-1 text-center">
            <div className="w-full">
              <p className="text-[11px] uppercase" style={{ color: 'rgba(255,255,255,0.6)' }}>{labels.emergency}</p>
              <p className="mt-0.5 text-[14px]" style={{ color: '#FFFFFF', fontWeight: 600 }}>{c.sosTitle}</p>
              <p className="mt-1 text-[12px] leading-[1.6]" style={{ color: 'rgba(255,255,255,0.66)' }}>
                {sos === 'confirm' ? c.sosBody : c.sosBody}
              </p>
            </div>
            <div className="mt-3 flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={sos === 'counting' ? reset : sos === 'confirm' ? fire : arm}
                className="inline-flex flex-col items-center justify-center rounded-full"
                style={{
                  width: 136,
                  height: 136,
                  background: sos === 'counting' || sos === 'confirm'
                    ? 'radial-gradient(circle at 50% 38%, #FF5A67, #A50F1B)'
                    : `radial-gradient(circle at 50% 38%, ${RED}, #8E0A16)`,
                  color: '#FFFFFF',
                  boxShadow: '0 0 54px rgba(225,29,46,0.75), inset 0 2px 0 rgba(255,255,255,0.4), inset 0 -14px 26px rgba(90,0,8,0.5)',
                }}
              >
                <span className="text-[19px]" style={{ fontWeight: 600 }}>
                  {sos === 'counting' ? String(count) : sos === 'confirm' ? labels.confirm : 'SOS'}
                </span>
                {sos === 'counting' ? <span className="text-[7.5px]" style={{ color: 'rgba(255,255,255,0.85)' }}>{labels.cancel}</span> : null}
              </button>
              {sos === 'confirm' ? (
                <span className="text-[11px]" style={{ color: 'rgba(255,255,255,0.7)' }}>{labels.confirmNow}</span>
              ) : null}
            </div>
          </div>
          {sos === 'sent' ? <p role="status" className="mt-2 text-[13px]" style={{ color: '#7BF2B0' }}>{c.sosSent}</p> : null}
          {sos === 'failed' ? <p role="alert" className="mt-2 text-[13px]" style={{ color: '#FFB3B8' }}>{c.sosFailed}</p> : null}
          {sos === 'confirm' || sos === 'counting' ? (
            <button type="button" onClick={reset} className="mt-2 text-[11.5px]" style={{ color: 'rgba(255,255,255,0.7)' }}>{labels.cancel}</button>
          ) : null}
        </div>

        {/* 3. The live location card. */}
        <Panel className="px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Glyph d={ICON.pin} colour={locationTime ? GREEN : MUTED} size={13} />
              <div>
                <p className="text-[14px]" style={{ color: TEXT }}>{labels.liveLocation}</p>
                <p className="text-[11.5px]" style={{ color: FAINT }}>{labels.liveSub}</p>
              </div>
            </div>
            <span className="inline-block rounded-full" style={{ width: 30, height: 17, background: locationTime ? 'rgba(34,224,122,0.45)' : 'rgba(255,255,255,0.10)', border: `1px solid ${PANEL_BORDER}` }} />
          </div>
          <div className="relative mt-2 flex h-[150px] items-center justify-center overflow-hidden" style={{ borderRadius: 14, border: `1px solid ${PANEL_BORDER}`, background: 'rgba(255,255,255,0.02)' }}>
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{
                backgroundImage: 'linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)',
                backgroundSize: '22px 22px',
              }}
            />
            <div className="relative flex flex-col items-center gap-1">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full" style={{ border: '1px dashed rgba(234,242,242,0.4)' }}>
                <span className="inline-block rounded-full" style={{ width: 6, height: 6, background: FAINT }} />
              </span>
            </div>
            <span
              className="absolute bottom-2 start-2 rounded-full px-2 py-[3px] text-[11px]"
              style={{ background: 'rgba(6,12,20,0.8)', border: `1px solid ${PANEL_BORDER}`, color: locationTime ? TEXT : MUTED }}
            >
              {locationTime || labels.noLocation}
            </span>
          </div>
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
            <span className="rounded-full px-2 py-0.5 text-[11.5px]" style={{ background: 'rgba(34,224,122,0.12)', border: '1px solid rgba(34,224,122,0.35)', color: GREEN }}>
              {labels.addContact}
            </span>
          </div>
          {contacts.length ? (
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {contacts.slice(0, 2).map((contact) => (
                <div key={contact.id} className="rounded-[14px] px-2 py-2" style={{ background: 'rgba(255,255,255,0.04)', border: `1px solid ${PANEL_BORDER}` }}>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[12px]" style={{ background: 'rgba(34,224,122,0.14)', color: GREEN }}>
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
                    <button type="button" className="flex flex-1 items-center justify-center gap-1 rounded-full py-[3px] text-[11px]" style={{ border: `1px solid ${PANEL_BORDER}`, color: TEXT }}>
                      <Glyph d={ICON.chat} size={9} colour={TEXT} />{labels.text}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <button type="button" onClick={onAddContact} className="mt-2 flex w-full items-center gap-2 rounded-[14px] px-2 py-2.5" style={{ border: '1px dashed rgba(255,255,255,0.22)' }}>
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

      {/* Rail: fixed outside the scroll area, so the cards run under it. */}
      <div
        className="relative flex items-center justify-between px-3 pb-2 pt-1.5"
        style={{ background: 'linear-gradient(180deg, rgba(5,10,18,0.55), rgba(5,10,18,0.96))', borderTop: '1px solid rgba(255,255,255,0.06)' }}
      >
          {labels.nav.map((label, index) => (
            <div key={label} className="flex flex-1 flex-col items-center gap-1">
              <NavIcon index={index} active={index === 2} />
              <span className="text-[11.5px]" style={{ color: index === 2 ? GREEN : FAINT }}>{label}</span>
            </div>
          ))}
        </div>
    </section>
  );
}
