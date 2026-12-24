// Settings: five groups in one list, not a long screen. Each row says what it
// holds and opens only what it needs.

import { useEffect, useState } from 'react';
import { LANGUAGES, isRtl, type Language } from '../../i18n';
import { Button, Dialog } from '../../ui';
import { Card } from './AppFrame';
import { Icon } from '../system/Icon';
import { shellCopy } from './copy';
import { currentSubscription, disableAlerts, enableAlerts, pushSupport } from '../../lib/push-client';

export interface SettingsProps {
  language: Language;
  name: string;
  email: string;
  theme: 'light' | 'dark';
  onLanguage: (language: Language) => void;
  onTheme: (theme: 'light' | 'dark') => void;
  onHelp: () => void;
  onSignOut: () => void;
  onDelete: () => void;
}

type NotifState = 'on' | 'off' | 'denied' | 'unsupported';

export function SettingsScreen({ language, name, email, theme, onLanguage, onTheme, onHelp, onSignOut, onDelete }: SettingsProps) {
  const copy = shellCopy(language);
  const rtl = isRtl(language);
  const chevron = rtl ? 'chevron_left' : 'arrow_forward';
  // A name that is only the email's local part is not a name: the app derived
  // it, nobody typed it. Say what is true instead of showing a half identity.
  const derived = email ? email.split('@')[0] : '';
  const shownName = name && name.trim() && name.trim() !== derived ? name : copy.settings.noName;
  const [langOpen, setLangOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [notif, setNotif] = useState<NotifState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (pushSupport() !== 'ready') {
        if (!cancelled) setNotif('unsupported');
        return;
      }
      const subscription = await currentSubscription().catch(() => null);
      if (!cancelled) setNotif(subscription ? 'on' : 'off');
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const toggleNotifications = async () => {
    if (notif === null || notif === 'unsupported' || busy) return;
    setBusy(true);
    try {
      if (notif === 'on') {
        const ok = await disableAlerts();
        setNotif(ok ? 'off' : 'on');
      } else {
        const result = await enableAlerts();
        setNotif(result === 'on' ? 'on' : result === 'denied' ? 'denied' : result === 'unsupported' ? 'unsupported' : 'off');
      }
    } finally {
      setBusy(false);
    }
  };

  const notifWord =
    notif === 'on'
      ? copy.settings.notifOn
      : notif === 'denied'
        ? copy.settings.notifDenied
        : notif === 'unsupported'
          ? copy.settings.notifUnsupported
          : notif === 'off'
            ? copy.settings.notifOff
            : '';

  return (
    <div className="space-y-5">
      <section>
        <p className="mb-2 px-1 text-[11.5px] font-medium" style={{ color: 'var(--nb-faint)' }}>
          {copy.settings.account}
        </p>
        <Card>
          <Row icon={<Icon name="person" size={16}  />} label={copy.settings.name} value={shownName} />
          <Row icon={<Icon name="help" size={16}  />} label={copy.settings.email} value={email || '—'} last />
        </Card>
      </section>

      <section>
        <p className="mb-2 px-1 text-[11.5px] font-medium" style={{ color: 'var(--nb-faint)' }}>
          {copy.settings.app}
        </p>
        <Card>
          <Row
            icon={<Icon name="language" size={16}  />}
            label={copy.settings.language}
            value={LANGUAGES.find((item) => item.id === language)?.label ?? ''}
            onClick={() => setLangOpen(true)}
            chevron={<Icon name={chevron} size={15} color="var(--nb-faint)" />}
          />
          <Row
            icon={theme === 'dark' ? <Icon name="dark_mode" size={16}  /> : <Icon name="light_mode" size={16}  />}
            label={copy.settings.theme}
            value={theme === 'dark' ? copy.settings.dark : copy.settings.light}
            onClick={() => onTheme(theme === 'dark' ? 'light' : 'dark')}
          />
          <Row
            icon={<Icon name="notifications" size={16}  />}
            label={copy.settings.notifications}
            value={notifWord}
            onClick={() => void toggleNotifications()}
            disabled={notif === null || notif === 'unsupported'}
            last
          />
        </Card>
      </section>

      <section>
        <p className="mb-2 px-1 text-[11.5px] font-medium" style={{ color: 'var(--nb-faint)' }}>
          {copy.settings.privacy}
        </p>
        <Card>
          <Row
            icon={<Icon name="lock" size={16}  />}
            label={copy.settings.privacyTitle}
            onClick={() => setPrivacyOpen(true)}
            chevron={<Icon name={chevron} size={15} color="var(--nb-faint)" />}
          />
          <Row
            icon={<Icon name="help" size={16}  />}
            label={copy.settings.help}
            onClick={onHelp}
            chevron={<Icon name={chevron} size={15} color="var(--nb-faint)" />}
          />
          <Row
            icon={<Icon name="info" size={16}  />}
            label={copy.settings.about}
            onClick={() => setAboutOpen(true)}
            chevron={<Icon name={chevron} size={15} color="var(--nb-faint)" />}
            last
          />
        </Card>
      </section>

      <div className="space-y-2">
        <Button variant="secondary" full icon={<Icon name="logout" size={15} aria-hidden="true"  />} onClick={onSignOut}>
          {copy.settings.signOut}
        </Button>
        <Button variant="danger" full icon={<Icon name="delete" size={15} aria-hidden="true"  />} onClick={onDelete}>
          {copy.settings.delete}
        </Button>
      </div>

      <Dialog open={langOpen} onClose={() => setLangOpen(false)} title={copy.settings.language} closeLabel={copy.settings.close}>
        <ul className="space-y-1.5">
          {LANGUAGES.map((item) => {
            const on = item.id === language;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    onLanguage(item.id);
                    setLangOpen(false);
                  }}
                  className="flex w-full items-center justify-between rounded-[12px] px-3 py-2.5 text-[14px]"
                  style={{
                    background: on ? 'var(--nb-accent-soft)' : 'var(--nb-panel)',
                    border: `1px solid ${on ? 'var(--nb-accent)' : 'var(--nb-border)'}`,
                    color: on ? 'var(--nb-accent)' : 'var(--nb-text)',
                  }}
                >
                  {item.label}
                  <span className="text-[11px] tabular-nums" style={{ color: 'var(--nb-faint)' }}>
                    {item.dir.toUpperCase()}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </Dialog>

      <Dialog
        open={privacyOpen}
        onClose={() => setPrivacyOpen(false)}
        title={copy.settings.privacyTitle}
        description={
          <>
            <p>{copy.settings.privacyKeeps}</p>
            <p>{copy.settings.privacyNotKept}</p>
          </>
        }
        closeLabel={copy.settings.close}
      />

      <Dialog
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        title={copy.settings.about}
        description={copy.settings.aboutBody}
        closeLabel={copy.settings.close}
      />
    </div>
  );
}

function Row({
  icon,
  label,
  value,
  onClick,
  chevron,
  last = false,
  disabled = false,
}: {
  icon: any;
  label: string;
  value?: string;
  onClick?: () => void;
  chevron?: any;
  last?: boolean;
  disabled?: boolean;
}) {
  const content = (
    <>
      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]" style={{ background: 'var(--nb-panel)', color: 'var(--nb-accent)' }}>
        {icon}
      </span>
      <span className="min-w-0 flex-1 truncate text-[13.5px]" style={{ color: 'var(--nb-text)' }}>
        {label}
      </span>
      {value ? (
        <span className="max-w-[52%] truncate text-[12px]" style={{ color: 'var(--nb-muted)' }} dir={value.includes('@') ? 'ltr' : undefined}>
          {value}
        </span>
      ) : null}
      {chevron}
    </>
  );
  const style = { borderTop: last ? 'none' : '1px solid var(--nb-border)' } as const;

  if (!onClick) {
    return (
      <div className="flex items-center gap-3 px-4 py-3" style={last ? undefined : { borderBottom: '1px solid var(--nb-border)' }}>
        {content}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex w-full items-center gap-3 px-4 py-3 text-start disabled:opacity-55"
      style={last ? undefined : { borderBottom: '1px solid var(--nb-border)' }}
    >
      {content}
    </button>
  );
}
