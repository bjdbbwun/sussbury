import { useRef, useState } from 'react';
import { copyFor, type Language } from '../i18n';
import { verdictLine } from '../i18n/check';
import { getAuthHeaders } from '../lib/api';
import { renderReasons } from '../lib/reasons';
import { verdictMeta, type ScanRow } from '../lib/types';
import { ScanNeon } from './ScanNeon';

/* ---------------------------------------------------------------------------
   The scan screen, wired to the same endpoints the check screen uses.

   The look is ScanNeon's. Everything under it is the real path: the message and
   the link go to /api/v1/scans/analyze, a picture is read by /api/read-image
   and then checked as a message, and the words on the card come from
   verdictMeta, which is the one place the verdict's wording is decided. Nothing
   here invents a result: with no answer yet the screen keeps its shape.
--------------------------------------------------------------------------- */

type Tone = 'safe' | 'suspicious' | 'dangerous' | 'unknown';

interface Answer {
  tone: Tone;
  label: string;
  line: string;
  reasons: string[];
  preview: string;
  meta: string[];
}

const KIND_WORD: Record<string, { url: string; message: string }> = {
  Arabic: { url: 'رابط', message: 'رسالة' },
  English: { url: 'Link', message: 'Message' },
  French: { url: 'Lien', message: 'Message' },
  German: { url: 'Link', message: 'Nachricht' },
  Spanish: { url: 'Enlace', message: 'Mensaje' },
  Dutch: { url: 'Link', message: 'Bericht' },
};

const LANG_CODE: Record<string, string> = { English: 'en', Arabic: 'ar', French: 'fr', Spanish: 'es', German: 'de', Dutch: 'nl' };

function toneOf(verdict: unknown): Tone {
  if (verdict === 'safe') return 'safe';
  if (verdict === 'suspicious') return 'suspicious';
  if (verdict === 'dangerous') return 'dangerous';
  return 'unknown';
}

function looksLikeUrl(value: string): boolean {
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(value) || /^[\w-]+(\.[\w-]+)+(\/|$|\?)/.test(value);
}

export function ScanNeonScreen({
  language,
  history,
  theme = 'dark',
  wide = false,
  onNav,
}: {
  language: Language;
  history: ScanRow[];
  theme?: 'dark' | 'light';
  wide?: boolean;
  onNav?: (index: number) => void;
}) {
  const copy = copyFor(language);
  const [field, setField] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const newest = history[0];
  const lastCheck = newest
    ? {
        label: `${String(newest.content_preview ?? '').slice(0, 6)}…${String(newest.content_preview ?? '').slice(-4)}`,
        verdict: toneOf(newest.verdict) === 'unknown' ? 'suspicious' : (toneOf(newest.verdict) as 'safe' | 'suspicious' | 'dangerous'),
        time: new Date(newest.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      }
    : undefined;

  const submit = async (raw?: string, fromPicture = false) => {
    const value = (raw ?? field).trim();
    if (!value || busy) return;
    setBusy(true);
    setError(null);
    try {
      const headers = await getAuthHeaders();
      if (!headers.Authorization) {
        setError(copy.needAuth);
        return;
      }
      const isUrl = !fromPicture && looksLikeUrl(value);
      const response = await fetch('/api/v1/scans/analyze', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          contentType: isUrl ? 'url' : 'message',
          content: value,
          language: LANG_CODE[language] ?? 'en',
          ...(fromPicture ? { fromPicture: true } : {}),
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        console.error('[Sussbury Scan]:', payload?.message || 'no message');
        setError(copy.serviceDown);
        setAnswer({
          tone: 'unknown',
          label: verdictMeta('unknown', null, copy, verdictLine[language], isUrl ? 'url' : 'message').label,
          line: verdictLine[language].unknown,
          reasons: [],
          preview: value.length > 80 ? `${value.slice(0, 77)}…` : value,
          meta: [(KIND_WORD[language] ?? KIND_WORD.English)[isUrl ? 'url' : 'message'], new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })],
        });
        return;
      }
      const tone = toneOf(payload?.scan?.verdict);
      const basis = payload?.scan?.verdictBasis === 'model' ? 'model' : 'rules';
      const kind = isUrl ? 'url' : 'message';
      const meta = verdictMeta(tone === 'unknown' ? 'unknown' : (tone as 'safe' | 'suspicious' | 'dangerous'), payload?.scan?.riskLevel ?? null, copy, verdictLine[language], kind, basis);
      const signals = Array.isArray(payload?.evidence?.signals) ? payload.evidence.signals : [];
      setAnswer({
        tone,
        label: meta.label,
        line: meta.line,
        // A cleared check says why in the line above; a list under it would
        // repeat that sentence at best and read as an accusation at worst.
        reasons: tone === 'dangerous' || tone === 'suspicious' ? renderReasons(signals, language) : [],
        preview: value.length > 80 ? `${value.slice(0, 77)}…` : value,
        meta: [(KIND_WORD[language] ?? KIND_WORD.English)[isUrl ? 'url' : 'message'], new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })],
      });
      setField('');
    } catch {
      setError(copy.serviceDown);
    } finally {
      setBusy(false);
    }
  };

  const onPicture = async (file: File) => {
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('image', file);
      const headers = await getAuthHeaders();
      const response = await fetch('/api/read-image', { method: 'POST', headers, body: form });
      const payload = await response.json().catch(() => ({}));
      const text = String(payload?.text ?? '').trim();
      if (!response.ok || !text) {
        setError(copy.serviceDown);
        return;
      }
      await submit(text, true);
    } catch {
      setError(copy.serviceDown);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full">
      <ScanNeon
        language={language}
        theme={theme}
        wide={wide}
        verdict={answer ? answer.tone : null}
        verdictWord={answer?.label}
        preview={answer?.preview}
        meta={answer?.meta}
        reasons={answer?.reasons}
        lastCheck={answer ? undefined : lastCheck}
        fieldValue={field}
        onFieldChange={setField}
        onFieldSubmit={() => void submit()}
        busy={busy}
        onNav={onNav}
        onPick={(kind) => {
          if (kind === 'media') fileRef.current?.click();
          else {
            setAnswer(null);
            document.querySelector<HTMLInputElement>('input[aria-label]')?.focus();
          }
        }}
      />
      {error ? (
        <p role="alert" className="px-4 pb-2 text-center text-[12.5px]" style={{ color: '#D9546A' }}>
          {error}
        </p>
      ) : null}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void onPicture(file);
          event.target.value = '';
        }}
      />
    </div>
  );
}
