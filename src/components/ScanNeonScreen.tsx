import { useEffect, useRef, useState } from 'react';
import { copyFor, type Language } from '../i18n';
import { fileVerdictLine, imageVerdictLine, inputCopy, messageVerdictLine, phoneCheckCopy, phoneVerdictLine, verdictLine } from '../i18n/check';
import { getAuthHeaders } from '../lib/api';
import { renderReasons } from '../lib/reasons';
import { explainVerdict, type EvidenceItem } from '../lib/verdict-explanation';
import { readImage } from '../lib/image-read';
import { identifyFile } from '../lib/file-identity';
import supabase from '../lib/supabase';
import { verdictMeta, type ScanRow } from '../lib/types';
import { isVerifiedDomain } from '../lib/verdict-card';
import { firstWalletAddress } from '../lib/wallet';
import { ScanNeon } from './ScanNeon';
import { ScanScreen } from './ScanScreen';
import { ResultScreen } from './ResultScreen';
import { moneyCardFromResponse, type OfficialNumber } from '../lib/money-card';
import { KNOWN_PHONE, type StepsLanguage } from '../lib/next-steps';
import { unknownReasonLine } from '../lib/unknown-reason';
import { ResultFeedback } from './ResultFeedback';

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
  /** The one sentence that says why, when the check found something. */
  headline?: string | null;
  /** The facts behind the verdict: the domain, the brand, the age, the number. */
  evidence?: EvidenceItem[];
  /** What the check could not establish, kept out of the reasons. */
  notes?: string[];
  /** The other findings, after the headline. */
  reasons: string[];
  /** Why there is no verdict, when the server recorded the day's budget ran out. */
  reasonLine?: string | null;
  findingCount?: number;
  preview: string;
  meta: string[];
  /** The engine's own risk level and score, so two checks of the same verdict can differ on the card. */
  riskLevel?: 'low' | 'medium' | 'high' | 'critical' | null;
  score?: number | null;
  /** Steps that replace the verdict's default ones, when the card knows more. */
  steps?: string[] | null;
  /** What the person actually checked, kept for the feedback control only. */
  content?: string;
  kind?: 'url' | 'message' | 'wallet';
  model?: string;
  /** The rule codes, never the page text. */
  signalCodes?: string[];
  /** True when the engine proved the domain belongs to the name it carries. */
  verified?: boolean;
}

// The word under the preview: what was checked. A wallet address is not a
// message, and a picture is not a message either: the server records both, and
// the card says the same word the history row says.
const KIND_WORD: Record<string, { url: string; message: string; file: string; wallet: string; image: string; phone: string }> = {
  Arabic: { url: 'رابط', message: 'رسالة', file: 'ملف', wallet: 'محفظة', image: 'صورة', phone: 'رقم' },
  English: { url: 'Link', message: 'Message', file: 'File', wallet: 'Wallet', image: 'Picture', phone: 'Number' },
  French: { url: 'Lien', message: 'Message', file: 'Fichier', wallet: 'Portefeuille', image: 'Image', phone: 'Numéro' },
  German: { url: 'Link', message: 'Nachricht', file: 'Datei', wallet: 'Wallet', image: 'Bild', phone: 'Nummer' },
  Spanish: { url: 'Enlace', message: 'Mensaje', file: 'Archivo', wallet: 'Cartera', image: 'Imagen', phone: 'Número' },
  Dutch: { url: 'Link', message: 'Bericht', file: 'Bestand', wallet: 'Wallet', image: 'Afbeelding', phone: 'Nummer' },
};

const LANG_CODE: Record<string, string> = { English: 'en', Arabic: 'ar', French: 'fr', Spanish: 'es', German: 'de', Dutch: 'nl' };

const clock = (date: Date = new Date()) => date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

function toneOf(verdict: unknown): Tone {
  if (verdict === 'safe') return 'safe';
  if (verdict === 'suspicious') return 'suspicious';
  if (verdict === 'dangerous') return 'dangerous';
  return 'unknown';
}

function looksLikeUrl(value: string): boolean {
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(value) || /^[\w-]+(\.[\w-]+)+(\/|$|\?)/.test(value);
}

/** The type word the card shows, taken from what the server recorded. */
function metaKindOf(contentType: unknown, fallback: 'url' | 'message' | 'wallet' | 'image' | 'phone'): 'url' | 'message' | 'wallet' | 'image' | 'phone' {
  if (contentType === 'url' || contentType === 'message' || contentType === 'image' || contentType === 'phone') return contentType;
  if (contentType === 'crypto_wallet') return 'wallet';
  return fallback;
}

// The sentence under the verdict names what was checked. A message read as a
// link told its reader «هذا الرابط» about a text message.
const lineTable = (kind: 'url' | 'wallet' | 'message' | 'image' | 'file' | 'phone', language: Language) =>
  kind === 'message'
    ? messageVerdictLine[language]
    : kind === 'phone'
      ? phoneVerdictLine[language]
      : kind === 'image'
        ? imageVerdictLine[language]
        : kind === 'file'
          ? fileVerdictLine[language]
          : verdictLine[language];

export function ScanNeonScreen({
  language,
  history,
  theme = 'dark',
  wide = false,
  onNav,
  onScanned,
  onBack,
  onHelp,
  bare = false,
  onResult,
}: {
  language: Language;
  history: ScanRow[];
  theme?: 'dark' | 'light';
  wide?: boolean;
  onNav?: (index: number) => void;
  /** A check just landed in the database, so the screens that count rows re-read it. */
  onScanned?: () => void;
  /** Leaves the screen: the header's back control, when the screen draws one. */
  onBack?: () => void;
  /** Opens the help sheet, the same one the settings screen opens. */
  onHelp?: () => void;
  /** Drawn inside the app frame: no top bar and no rail of its own. */
  bare?: boolean;
  /** Tells the frame that a result is on screen, so its header can say so. */
  onResult?: (open: boolean) => void;
}) {
  const copy = copyFor(language);
  // The word under the preview: a link, a message, a wallet or a picture.
  const word = (kind: 'url' | 'message' | 'file' | 'wallet' | 'image' | 'phone') => (KIND_WORD[language] ?? KIND_WORD.English)[kind];
  const [field, setField] = useState('');
  // Optional, and it never leaves the request: the server keeps the verdict and
  // the signals, never this.
  const [sender, setSender] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  // Whose number this is, when the person pasted a phone number: the registry
  // of numbers institutions publish, which the money route already reads.
  const [official, setOfficial] = useState<OfficialNumber | null>(null);
  // The row this result is stored as. Saving is a flag on that row, so the person
  // can come back to it without searching the whole history.
  const [savedScan, setSavedScan] = useState<{ id: string; saved: boolean } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const newest = history[0];
  const newestPreview = String(newest?.content_preview ?? '').trim();
  const lastCheck = newest
    ? {
        // A picture row keeps no preview, so there is nothing to shorten: the
        // row's own type word stands in rather than an empty ellipsis.
        label: newestPreview
          ? `${newestPreview.slice(0, 6)}…${newestPreview.slice(-4)}`
          : word(
              newest.content_type === 'url'
                ? 'url'
                : newest.content_type === 'crypto_wallet'
                  ? 'wallet'
                  : newest.content_type === 'image'
                    ? 'image'
                    : 'message',
            ),
        verdict: toneOf(newest.verdict) === 'unknown' ? 'suspicious' : (toneOf(newest.verdict) as 'safe' | 'suspicious' | 'dangerous'),
        time: clock(new Date(newest.timestamp)),
      }
    : undefined;

  // One check, whatever the entry point: the field, a message read out of a
  // picture, or a link read out of a QR code. `fromPicture` travels with the
  // request, so the record keeps the type the person actually used instead of
  // calling a picture a message.
  const runCheck = async (value: string, options: { isUrl: boolean; fromPicture: boolean }) => {
    const { isUrl, fromPicture } = options;
    setBusy(true);
    setError(null);
    setOfficial(null);
    try {
      const headers = await getAuthHeaders();
      if (!headers.Authorization) {
        setError(copy.needAuth);
        return;
      }
      // A bare phone number is a number check, not a one-line message: the
      // registry is what we hold about it, and the card must say «رقم».
      const looksLikeNumber = /^[+]?[\d\s()-]{6,20}$/.test(value.trim()) && (value.replace(/\D/g, '').length >= 6);
      const kind = isUrl ? 'url' : firstWalletAddress(value) ? 'wallet' : looksLikeNumber ? 'phone' : 'message';
      const response = await fetch('/api/v1/scans/analyze', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          contentType: kind,
          content: value,
          language: LANG_CODE[language] ?? 'en',
          ...(fromPicture ? { fromPicture: true } : {}),
          // Only when the person filled it: an empty field sends nothing at all.
          ...(!isUrl && sender.trim() ? { sender: sender.trim() } : {}),
        }),
      });
      const payload = await response.json().catch(() => ({}));
      // A 5xx is our failure, not a verdict about the person's link. Saying
      // "we could not verify" inside a result card reads as a judgement on the
      // link, which is the one thing this screen must never do by accident.
      if (response.status >= 500) {
        setError(copy.serviceDown);
        return;
      }
      if (!response.ok) {
        console.error('[Tersok Scan]:', payload?.message || 'no message', payload?.code || '');
        // Name the cause instead of blaming the moment. An address that does
        // not resolve, one that did not answer, and a check that fell over on
        // our side are three different things to a person holding a phone.
        const code = String(payload?.code ?? '');
        // A number we do not check is not a check that failed. Showing a verdict
        // card for it told the person «we could not read this message» about a
        // number, and hid the only useful fact: it is not a Moroccan number.
        if (code === 'bad_phone') {
          setError(phoneCheckCopy[language].notMoroccan);
          return;
        }
        const cause =
          code === 'DNS_NO_RECORD'
            ? copy.addressNotFound
            : code === 'UPSTREAM_TIMEOUT' || code === 'TIMEOUT' || code === 'NO_RESPONSE'
              ? copy.addressNoAnswer
              : response.status >= 500
                ? copy.engineDown
                : copy.serviceDown;
        setError(cause);
        setAnswer({
          tone: 'unknown',
          label: verdictMeta('unknown', null, copy, lineTable(kind, language), kind).label,
          line: lineTable(kind, language).unknown,
          reasons: [],
          preview: value.length > 80 ? `${value.slice(0, 77)}…` : value,
          meta: [word(kind), clock()],
          riskLevel: null,
          score: null,
        });
        return;
      }
      const tone = toneOf(payload?.scan?.verdict);
      // What the server recorded wins over the client's guess: a BTC address
      // pasted into the one field came back labelled «رسالة» because the screen
      // decided the type itself. The row and the card now say one word.
      const shownKind = metaKindOf(payload?.scan?.contentType, kind);
      const basis = payload?.scan?.verdictBasis === 'model' ? 'model' : 'rules';
      const signals = Array.isArray(payload?.evidence?.signals) ? payload.evidence.signals : [];
      const meta = verdictMeta(tone === 'unknown' ? 'unknown' : (tone as 'safe' | 'suspicious' | 'dangerous'), payload?.scan?.riskLevel ?? null, copy, lineTable(shownKind, language), kind, basis, null, isVerifiedDomain(signals));
      const level = payload?.scan?.riskLevel;
      const riskLevel = level === 'low' || level === 'medium' || level === 'high' || level === 'critical' ? level : null;
      const score = typeof payload?.scan?.riskScore === 'number' ? payload.scan.riskScore : null;
      // One sentence that says why, then the rest underneath. A cleared check
      // says why in the line above; a list under it would repeat that sentence
      // at best and read as an accusation at worst.
      const found = tone === 'dangerous' || tone === 'suspicious';
      const explanation = found
        ? explainVerdict({ verdict: tone, signals, kind, content: value, language })
        : null;
      // A green card that says only «موثق» leaves the person guessing what was
      // proven. The proof is the engine's own sentence about the domain, and it
      // is the headline when there is nothing else to say.
      const proofLine = isVerifiedDomain(signals)
        ? renderReasons(signals.filter((signal: { code?: string }) => signal?.code === 'VERIFIED_DOMAIN'), language, 1)[0] ?? null
        : null;
      // The reason the verdict is missing, from the codes the server stored.
      const storedExplanation = typeof payload?.scan?.explanation === 'string' ? payload.scan.explanation : '';
      const noVerdictReason = tone === 'unknown' ? unknownReasonLine(storedExplanation, language) : null;
      setAnswer({
        tone,
        label: meta.label,
        line: meta.line,
        reasonLine: noVerdictReason,
        headline: explanation?.headline ?? proofLine ?? null,
        evidence: explanation?.evidence ?? [],
        notes: explanation?.notes ?? [],
        reasons: explanation?.supporting ?? [],
        findingCount: explanation?.findingCount ?? 0,
        preview: value.length > 80 ? `${value.slice(0, 77)}…` : value,
        meta: [word(shownKind), clock()],
        riskLevel,
        score,
        content: value,
        kind: isUrl ? 'url' : kind === 'wallet' ? 'wallet' : kind === 'phone' ? 'phone' : 'message',
        model: typeof payload?.scan?.aiModel === 'string' ? payload.scan.aiModel : 'rules-only',
        signalCodes: signals.map((signal: { code?: string }) => String(signal?.code ?? '')).filter(Boolean),
        nextCodes: Array.isArray(payload?.explain?.next) ? payload.explain.next : null,
        verified: isVerifiedDomain(signals),
      });
      // A phone number has an answer the analyze route cannot give: whose
      // number it is, from the registry of numbers institutions publish for
      // their own customers. It is fetched after the verdict so a slow registry
      // never delays the card, and a failure leaves the card as it was.
      if (kind === 'phone') {
        void (async () => {
          try {
            const moneyResponse = await fetch('/api/v1/money/check', {
              method: 'POST',
              headers,
              body: JSON.stringify({ value }),
            });
            const moneyData = await moneyResponse.json().catch(() => ({}));
            if (moneyResponse.ok && moneyData?.reports) {
              const found = moneyCardFromResponse(moneyData, { kind: 'phone', value }, value).official;
              setOfficial(found);
              // A number the registry knows is not "unknown". The verdict stays
              // what the reports say - nothing - but the card says what is
              // actually known: whose number it is, and that this proves
              // nothing about the caller.
              if (found) {
                const known = KNOWN_PHONE[(LANG_CODE[language] ?? 'en') as StepsLanguage];
                setAnswer((previous) =>
                  previous && previous.tone === 'unknown'
                    ? { ...previous, label: known.label, line: known.line, steps: known.steps }
                    : previous,
                );
              }
            }
          } catch {
            // No registry line; the verdict stands on its own.
          }
        })();
      }
      setField('');
      onScanned?.();
    } catch {
      // A request that never left the phone is the connection. Saying "the check
      // could not run" for that sends the person to retry on the same weak link.
      setError(copy.networkDown);
    } finally {
      setBusy(false);
    }
  };

  // The frame's header names the screen that is open. A result is its own
  // screen, so the header says «النتيجة» while one is on display.
  useEffect(() => {
    onResult?.(Boolean(answer));
  }, [answer, onResult]);

  useEffect(() => {
    if (!answer) {
      setSavedScan(null);
      return;
    }
    let alive = true;
    // The row is written by the server as the check finishes, so it can land a
    // moment after the answer does. Three tries, then the button simply is not
    // offered rather than promising a save that has nothing to write to.
    void (async () => {
      for (let attempt = 0; attempt < 4 && alive; attempt += 1) {
        const { data } = await (supabase as any)
          .from('scan_history')
          .select('id, saved')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (data) {
          if (alive) setSavedScan({ id: data.id, saved: Boolean(data.saved) });
          return;
        }
        await new Promise((resolve) => { setTimeout(resolve, 1500); });
      }
    })();
    return () => {
      alive = false;
    };
  }, [answer]);

  // Optimistic: the word changes the moment the finger lifts, and goes back if
  // the write fails.
  const toggleSaved = async () => {
    if (!savedScan) return;
    const next = !savedScan.saved;
    setSavedScan({ ...savedScan, saved: next });
    const { data, error } = await (supabase as any).rpc('toggle_saved_scan', { p_scan_id: savedScan.id });
    if (error) setSavedScan({ ...savedScan, saved: !next });
    else if (typeof data === 'boolean') setSavedScan({ ...savedScan, saved: data });
  };

  const submit = async (raw?: string, fromPicture = false) => {
    const value = (raw ?? field).trim();
    if (!value || busy) return;
    await runCheck(value, { isUrl: !fromPicture && looksLikeUrl(value), fromPicture });
  };

  // A picture goes in, and one of the two existing paths runs: a QR code is a
  // link, and a picture of a message is the message. What the file really is
  // comes first, so a program with a photo's name is answered here and nothing
  // opens it. The reading itself happens on the server, which takes the picture
  // as raw bytes: posting it as a form field is what used to fail every time.
  const onPicture = async (file: File) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setAnswer(null);
    try {
      const identity = await identifyFile(file);
      if (identity.dangerous) {
        const meta = verdictMeta('dangerous', 'high', copy, fileVerdictLine[language] ?? fileVerdictLine.English, 'file');
        // A file the engine refuses is explained the same way a link is: the
        // sentence first, the rest underneath, the evidence beside it.
        const explanation = explainVerdict({
          verdict: 'dangerous',
          signals: identity.findings as never,
          kind: 'file',
          content: file.name,
          language,
        });
        setAnswer({
          tone: 'dangerous',
          label: meta.label,
          line: meta.line,
          headline: explanation.headline,
          evidence: explanation.evidence,
          notes: explanation.notes,
          reasons: explanation.supporting,
          findingCount: explanation.findingCount,
          preview: file.name,
          meta: [word('file'), clock()],
          riskLevel: 'high',
          score: 95,
        });
        return;
      }
      const headers = await getAuthHeaders();
      if (!headers.Authorization) {
        setError(copy.needAuth);
        return;
      }
      const read = await readImage(file, headers.Authorization);
      if (read.kind === 'empty') {
        const words = inputCopy[language];
        setError(
          read.reason === 'not-an-image'
            ? words.imageWrongType
            : read.reason === 'network'
              ? copy.networkDown
              : read.reason === 'reader-unavailable'
                ? words.imageReaderDown
                : read.reason === 'too-big'
                  ? words.imageTooBig
                  : read.reason === 'sign-in'
                    ? words.imageSignIn
                    : read.reason === 'rate-limit'
                      ? words.imageRateLimit
                      : read.reason === 'server'
                        ? words.imageServer
                        : read.reason === 'format'
                          ? words.imageFormat
                          : words.imageUnreadable,
        );
        return;
      }
      if (read.kind === 'qr') {
        setField('');
        await runCheck(read.url, { isUrl: true, fromPicture: true });
        return;
      }
      setField('');
      await runCheck(read.text, { isUrl: false, fromPicture: true });
    } catch (err) {
      console.error('[Tersok Image]:', err);
      setError(inputCopy[language].imageUnreadable);
    } finally {
      setBusy(false);
    }
  };

  /**
   * Sharing a result.
   *
   * The share sheet can exist and still refuse: a cancelled share, a browser
   * without a handler, a page that is not allowed to share. A control that does
   * nothing in that case is the defect, so every refusal falls back to the
   * clipboard and says which one happened.
   */
  const shareAnswer = async () => {
    if (!answer) return;
    const text = [answer.label, answer.line].filter(Boolean).join(' - ');
    setNotice(null);
    try {
      if (!navigator.share) throw new Error('no-share');
      await navigator.share({ title: answer.label, text });
      return;
    } catch {
      try {
        await navigator.clipboard.writeText(text);
        setNotice(inputCopy[language].shareCopied);
      } catch {
        setNotice(inputCopy[language].shareFailed);
      }
    }
  };

  // The check screen is the dark design now; the result still renders through
  // the existing card until its own screen is converted.
  if (!answer) {
    return (
      <ScanScreen
        language={language}
        value={field}
        onValue={setField}
        onSubmit={() => void submit()}
        busy={busy}
        error={error}
        onPaste={() => {
          setError(null);
          void navigator.clipboard?.readText?.()
            .then((text) => {
              if (text && text.trim()) setField(text);
              else setError(inputCopy[language].pasteEmpty);
            })
            .catch(() => setError(inputCopy[language].pasteEmpty));
        }}
        onPick={onPicture}
      />
    );
  }

  if (answer) {
    return (
      <ResultScreen
        language={language}
        kind={answer.kind ?? 'message'}
        tone={answer.tone}
        label={answer.label}
        line={answer.line}
        reasonLine={answer.reasonLine ?? null}
        headline={answer.headline}
        reasons={answer.reasons}
        notes={answer.notes}
        meta={answer.meta}
        preview={answer.content || answer.preview}
        official={official}
        steps={answer.steps ?? null}
        onBack={onBack}
        onAgain={() => {
          setAnswer(null);
          setField('');
          setError(null);
        }}
        saved={savedScan?.saved ?? false}
        canSave={Boolean(savedScan)}
        onToggleSaved={() => void toggleSaved()}
        onShare={() => void shareAnswer()}
        signals={answer.signalCodes ?? []}
        nextCodes={answer.nextCodes ?? null}
      >
        <div className="mt-3 rounded-[18px] px-4 py-3" style={{ background: 'var(--surface-2)', border: '1px solid var(--line)' }}>
          <ResultFeedback
            copy={copy}
            language={language}
            verdict={answer.tone === 'safe' || answer.tone === 'suspicious' || answer.tone === 'dangerous' ? answer.tone : 'unknown'}
            content={answer.content}
            kind={answer.kind ?? 'message'}
            model={answer.model ?? 'rules-only'}
            score={answer.score ?? null}
            signals={answer.signalCodes ?? null}
          />
        </div>
        {notice ? (
          <p className="mt-2 text-center text-[12px]" style={{ color: 'var(--muted)' }}>{notice}</p>
        ) : null}
      </ResultScreen>
    );
  }

  return (
    <div className="w-full">
      <ScanNeon
        bare={bare}
        onBack={onBack}
        language={language}
        theme={theme}
        wide={wide}
        verdict={answer ? answer.tone : null}
        verdictWord={answer?.label}
        verified={answer?.verified ?? false}
        preview={answer?.preview}
        copyValue={answer?.content ?? ''}
        meta={answer?.meta}
        reasons={answer?.reasons}
        headline={answer?.headline ?? ''}
        evidence={answer?.evidence ?? []}
        notes={answer?.notes ?? []}
        findingCount={answer?.findingCount ?? 0}
        riskLevel={answer?.riskLevel ?? null}
        score={answer?.score ?? null}
        lastCheck={answer ? undefined : lastCheck}
        fieldValue={field}
        onFieldChange={setField}
        senderValue={sender}
        onSenderChange={setSender}
        senderLabel={inputCopy[language].senderLabel}
        senderHint={inputCopy[language].senderHint}
        onFieldSubmit={() => void submit()}
        busy={busy}
        onNav={onNav}
        onPick={(kind) => {
          if (kind === 'media') fileRef.current?.click();
          else setAnswer(null);
        }}
        footer={
          answer && answer.content ? (
            <div className="mt-3 px-4 py-3" style={{ borderRadius: 18, background: 'var(--surface-2)', border: '1px solid rgba(255,255,255,0.09)' }}>
              <ResultFeedback
                copy={copy}
                language={language}
                verdict={answer.tone === 'safe' || answer.tone === 'suspicious' || answer.tone === 'dangerous' ? answer.tone : 'unknown'}
                content={answer.content}
                kind={answer.kind ?? 'message'}
                model={answer.model ?? 'rules-only'}
                score={answer.score ?? null}
                signals={answer.signalCodes ?? null}
              />
            </div>
          ) : null
        }
      />
      {error ? (
        <p role="alert" className="px-4 pb-2 text-center text-[12.5px]" style={{ color: 'var(--danger-ink)' }}>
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
