// The two layers of the explanation that a verdict card does not carry.
//
// The card already says what fired (the reasons) and what to do (the steps).
// What it never said is where the message sits in the scammer's own script and
// what happens if the reader follows it. Both come from `explain()`, which reads
// the signals that fired; nothing here is written per message, so the screen
// cannot claim a playbook the engine did not recognise.
//
// The category sentence is the product's existing taxonomy line, seeded from the
// IC3 report and already translated six ways, so the words a person reads about
// the scam are the same words the rest of the app uses.

import type { MessageReport, MessageSignalCode } from '../lib/message-check';
import { explain, type ConsequenceCode, type PlaybookStage } from '../lib/explain/layers';
import { matchScam, scamName } from '../lib/scam-taxonomy';
import { layerCopy as COPY } from '../i18n/layers';

const C = {
  ink: 'var(--ink)',
  ink2: 'var(--muted)',
  ink3: 'var(--faint)',
  line: 'var(--line)',
};



export interface FourLayersProps {
  language: string;
  verdict: string;
  /** Either the codes alone, or the signals with their severity and params. */
  signals: Array<string | { code: string; severity?: string; params?: Record<string, string | number> }>;
}

export function FourLayers({ language, verdict, signals }: FourLayersProps) {
  const copy = COPY[language] ?? COPY.English;
  // The card passes the codes it was given; a caller that has the whole signal
  // passes the whole signal. Both are read the same way, so a code can never be
  // silently dropped as `undefined` and leave the layers empty.
  const rows = signals.map((signal) =>
    typeof signal === 'string'
      ? { code: signal, severity: 'medium' as const, params: undefined }
      : { code: signal.code, severity: (signal.severity as MessageReport['signals'][number]['severity']) ?? 'medium', params: signal.params },
  ).filter((row) => Boolean(row.code));

  const report: MessageReport = {
    verdict: verdict === 'suspicious' ? 'suspicious' : verdict === 'dangerous' ? 'dangerous' : 'clean',
    riskScore: null,
    signals: rows.map((row) => ({
      code: row.code as MessageSignalCode,
      severity: row.severity,
      params: row.params,
    })),
    link: null,
    language: 'en',
    phone: null,
  };

  const explained = explain({ report });
  const category = matchScam(rows.map((row) => ({ code: row.code, severity: row.severity, params: row.params })));

  const playbookKnown = Boolean(category) || Boolean(explained.playbook.stage);
  // The outcome is only stated when a signal named one. A dangerous link whose
  // codes are about a domain says nothing about the money, and silence is
  // better than a sentence the engine did not support.
  const outcomeKnown = explained.consequence !== 'nothing_found';

  // A clean message, or one where nothing fired, gets one honest line and no
  // invented playbook: there is no script to describe if no script was found.
  if (explained.noEvidence || explained.logic.length === 0) {
    return (
      <section className="mt-5">
        <p className="text-[13px] leading-[1.75]" style={{ color: C.ink2 }}>{copy.noEvidence}</p>
      </section>
    );
  }

  return (
    <>
      {playbookKnown ? (
      <section className="mt-5">
        <h2 className="sys-section">{copy.playbook}</h2>
        <div style={{ border: `1px solid ${C.line}`, borderRadius: 'var(--r-card)', padding: 'var(--sp-4)' }}>
          {category ? (
            <p className="text-[13.5px] leading-[1.75]" style={{ color: C.ink }}>{scamName(category, language)}</p>
          ) : null}
          {explained.playbook.stage ? (
            <p className="mt-1 text-[13px] leading-[1.75]" style={{ color: C.ink2 }}>
              {copy.stageLabel}: {copy.stages[explained.playbook.stage]}
            </p>
          ) : null}
        </div>
      </section>
      ) : null}

      {outcomeKnown ? (
        <section className="mt-5">
          <h2 className="sys-section">{copy.consequence}</h2>
          <p className="text-[13.5px] leading-[1.75]" style={{ color: C.ink }}>
            {copy.outcomes[explained.consequence]}
          </p>
        </section>
      ) : null}
    </>
  );
}
