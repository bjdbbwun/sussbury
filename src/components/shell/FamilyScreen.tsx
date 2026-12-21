// Family: the people in the circle, one card each, with what is actually known
// about them and the two things you can do with a number: call it or write to it.

import { useState } from 'react';
import { MessageCircle, Phone, Plus, UserPlus, X } from 'lucide-react';
import { type Language } from '../../i18n';
import { Button, Dialog } from '../../ui';
import { Card } from './AppFrame';
import { shellCopy } from './copy';

export interface FamilyContact {
  id: string;
  name: string;
  relationship: string;
  phone: string;
}

export interface FamilyProps {
  language: Language;
  contacts: FamilyContact[];
  alerts: number;
  onAdd: (contact: { name: string; relationship: string; phone: string }) => Promise<boolean>;
  onRemove: (id: string) => Promise<boolean>;
  onCall: (phone: string) => void;
  onText: (phone: string) => void;
}

export function FamilyScreen({ language, contacts, alerts, onAdd, onRemove, onCall, onText }: FamilyProps) {
  const copy = shellCopy(language);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState({ name: '', relationship: '', phone: '' });

  const save = async () => {
    if (!draft.name.trim() || !draft.phone.trim()) return;
    setSaving(true);
    setFailed(false);
    const ok = await onAdd({ name: draft.name.trim(), relationship: draft.relationship.trim(), phone: draft.phone.trim() });
    setSaving(false);
    if (!ok) {
      setFailed(true);
      return;
    }
    setDraft({ name: '', relationship: '', phone: '' });
    setAdding(false);
  };

  return (
    <div className="space-y-4">
      <Button variant="primary" full icon={<Plus size={16} aria-hidden="true" />} onClick={() => setAdding(true)}>
        {copy.family.add}
      </Button>

      {contacts.length === 0 ? (
        <Card>
          <div className="px-5 py-10 text-center">
            <span
              className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-full"
              style={{ background: 'var(--nb-panel)', border: '1px solid var(--nb-border)' }}
            >
              <UserPlus size={20} strokeWidth={1.8} color="var(--nb-accent)" aria-hidden="true" />
            </span>
            <p className="text-[15px] font-semibold">{copy.family.empty}</p>
            <p className="mx-auto mt-1.5 max-w-[280px] text-[12.5px] leading-relaxed" style={{ color: 'var(--nb-muted)' }}>
              {copy.family.emptyBody}
            </p>
          </div>
        </Card>
      ) : (
        <ul className="space-y-3">
          {contacts.map((contact) => (
            <li key={contact.id}>
              <Card>
                <div className="p-4">
                  <div className="flex items-start gap-3">
                    <span
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[16px] font-semibold"
                      style={{ background: 'var(--nb-accent-soft)', color: 'var(--nb-accent)' }}
                    >
                      {(contact.name || '?').trim().charAt(0)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-semibold leading-snug">{contact.name}</p>
                      <p className="mt-0.5 truncate text-[12px]" style={{ color: 'var(--nb-muted)' }} dir="ltr">
                        {contact.phone}
                      </p>
                      <p className="mt-1 text-[11.5px]" style={{ color: 'var(--nb-faint)' }}>
                        {contact.relationship ? `${contact.relationship} · ${copy.family.member}` : copy.family.member}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onRemove(contact.id)}
                      aria-label={copy.family.remove}
                      title={copy.family.remove}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-[10px]"
                      style={{ background: 'var(--nb-panel)', color: 'var(--nb-faint)' }}
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onCall(contact.phone)}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[12px] text-[12.5px]"
                      style={{ background: 'var(--nb-panel)', border: '1px solid var(--nb-border)', color: 'var(--nb-text)' }}
                    >
                      <Phone size={13} aria-hidden="true" />
                      {copy.family.call}
                    </button>
                    <button
                      type="button"
                      onClick={() => onText(contact.phone)}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[12px] text-[12.5px]"
                      style={{ background: 'var(--nb-panel)', border: '1px solid var(--nb-border)', color: 'var(--nb-text)' }}
                    >
                      <MessageCircle size={13} aria-hidden="true" />
                      {copy.family.text}
                    </button>
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={adding}
        onClose={() => setAdding(false)}
        title={copy.family.addTitle}
        closeLabel={copy.settings.close}
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdding(false)}>
              {copy.family.cancel}
            </Button>
            <Button
              variant="primary"
              loading={saving}
              disabled={!draft.name.trim() || !draft.phone.trim()}
              onClick={() => void save()}
            >
              {copy.family.save}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {(
            [
              ['name', copy.family.name, 'text'],
              ['relationship', copy.family.relationship, 'text'],
              ['phone', copy.family.phone, 'tel'],
            ] as const
          ).map(([key, label, type]) => (
            <label key={key} className="block">
              <span className="mb-1 block text-[12px]" style={{ color: 'var(--nb-muted)' }}>
                {label}
              </span>
              <input
                type={type}
                value={draft[key]}
                dir={key === 'phone' ? 'ltr' : undefined}
                onChange={(event) => setDraft((current) => ({ ...current, [key]: event.target.value }))}
                className="h-11 w-full rounded-[12px] px-3 text-[14px] outline-none"
                style={{ background: 'var(--bg-soft)', border: '1px solid var(--nb-border)', color: 'var(--nb-text)' }}
              />
            </label>
          ))}
          {failed ? (
            <p className="text-[12px]" style={{ color: 'var(--danger-ink)' }}>
              {copy.family.failed}
            </p>
          ) : null}
          {alerts > 0 ? <p className="text-[11.5px]" style={{ color: 'var(--nb-faint)' }}>{copy.family.alerts}: {alerts}</p> : null}
        </div>
      </Dialog>
    </div>
  );
}
