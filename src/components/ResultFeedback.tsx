// Was this verdict right?
//
// Two taps at the bottom of the card, then the one step that matters: the person
// says in so many words whether we may keep the message to learn from. A scan on
// its own is not a training row. Without that yes the request carries no consent
// and the server refuses it, so nothing is stored and nothing is sent.
//
// The honest reason for asking is on the card, because it is the only reason
// worth giving: there is no public collection of Moroccan Darija scam messages,
// and this button is what builds one.

import { Fragment, useState } from 'react';

import type { Copy, Language } from '../i18n';
import { Button } from '../ui';
import { getAuthHeaders } from '../lib/api';
import { rememberFeedbackHandle } from '../lib/feedback-handles';
import type { Verdict } from '../lib/types';

// Two mistakes, in the person's own terms. A scam we did not catch is a miss;
// a normal thing we flagged is a false alarm. The correction follows from the
// reason, so the person answers once instead of translating into our words.
const REASONS: Array<{ value: 'scam_missed' | 'normal_flagged'; key: keyof Copy; correction: 'safe' | 'suspicious' | 'dangerous' }> = [
  { value: 'scam_missed', key: 'feedbackReasonMissed', correction: 'dangerous' },
  { value: 'normal_flagged', key: 'feedbackReasonFlagged', correction: 'safe' },
];

export interface ResultFeedbackProps {
  copy: Copy;
  language: Language;
  verdict: Verdict;
  content: string;
  kind: 'url' | 'wallet' | 'message' | 'file';
  model: string;
  /** The engine's own numbers, so the row says what the card said. */
  score?: number | null;
  signals?: string[] | null;
}

export function ResultFeedback({ copy, language, verdict, content, kind, model, score = null, signals = null }: ResultFeedbackProps) {
  const [step, setStep] = useState<'ask' | 'why' | 'consent' | 'sent'>('ask');
  const [agreed, setAgreed] = useState<boolean | null>(null);
  const [reason, setReason] = useState<'scam_missed' | 'normal_flagged' | ''>('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  // The consent and the reason name what is kept. On a link card the message
  // wording is wrong twice over: nothing called a message was checked, and the
  // reason talks about Darija scam texts rather than about a page.
  const isMessage = kind === 'message';
  const consentCopy = isMessage ? copy.feedbackConsent : copy.feedbackConsentCheck;
  const whyCopy = isMessage ? copy.feedbackWhy : copy.feedbackWhyCheck;

  if (step === 'sent') {
    return <p className="text-[12.5px] leading-relaxed text-muted">{copy.feedbackThanks}</p>;
  }

  const submit = async (consent: boolean) => {
    if (agreed === null) return;
    // Declining is a real answer: the card thanks them and nothing leaves the
    // device beyond the check that already ran.
    if (!consent) {
      setStep('sent');
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      const headers = await getAuthHeaders();
      const response = await fetch('/api/v1/feedback', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          content,
          contentKind: kind,
          productVerdict: verdict,
          agreed,
          correction: agreed ? null : (REASONS.find((option) => option.value === reason)?.correction ?? null),
          reason: agreed ? null : reason || null,
          note: note.trim() || null,
          score,
          signals,
          language,
          model,
          consent: true,
        }),
      });
      if (!response.ok) throw new Error('refused');
      // The row's own handle comes back with the yes. It is kept on this device
      // so a later deletion can find the row without the server's salt.
      const saved = await response.json().catch(() => null);
      rememberFeedbackHandle((saved as { handle?: unknown } | null)?.handle);
      setStep('sent');
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="border-t border-line pt-4">
      {step === 'ask' ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[13px] text-muted">{copy.feedbackAsk}</p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              setAgreed(true);
              setStep('consent');
            }}
          >
            {copy.feedbackYes}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              setAgreed(false);
              setStep('why');
            }}
          >
            {copy.feedbackNo}
          </Button>
        </div>
      ) : null}

      {step === 'why' || step === 'consent' ? (
        <div className="space-y-1.5">
          <p className="text-[12px] text-faint">{copy.feedbackPreviewLabel}</p>
          <p
            dir="auto"
            className="max-h-24 overflow-y-auto whitespace-pre-wrap break-words rounded-[var(--r-md)] border border-line bg-surface px-3 py-2 text-[12.5px] leading-relaxed text-ink"
          >
            {content}
          </p>
          <p className="text-[11.5px] leading-relaxed text-warn">
            {copy.feedbackSensitiveWarning}
          </p>
        </div>
      ) : null}

      {step === 'why' ? (
        <div className="space-y-3">
          <p className="text-[13px] text-muted">{copy.feedbackCorrection}</p>
          <div className="flex flex-wrap gap-2">
            {REASONS.map((option) => (
              <Fragment key={option.value}>
                <Button
                  type="button"
                  variant={reason === option.value ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => setReason(option.value)}
                >
                  {copy[option.key] as string}
                </Button>
              </Fragment>
            ))}
          </div>
          <input
            type="text"
            value={note}
            maxLength={500}
            placeholder={copy.feedbackNote}
            onChange={(event) => setNote(event.target.value)}
            className="w-full rounded-[var(--r-md)] border border-line-strong bg-surface px-3.5 py-2 text-[13px] text-ink placeholder:text-faint focus:border-accent focus:outline-none"
          />
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="primary" size="sm" disabled={!reason} onClick={() => setStep('consent')}>
              {copy.feedbackSend}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setStep('ask')}>
              {copy.feedbackCancel}
            </Button>
          </div>
        </div>
      ) : null}

      {step === 'consent' ? (
        <div className="space-y-3">
          <p className="text-[12.5px] leading-relaxed text-muted">{whyCopy}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="primary" size="sm" disabled={busy} onClick={() => submit(true)}>
              {consentCopy}
            </Button>
            <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => submit(false)}>
              {copy.feedbackCancel}
            </Button>
          </div>
          {failed ? <p className="text-[12px] text-faint">{copy.feedbackError}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
