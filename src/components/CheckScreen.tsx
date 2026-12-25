import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ImagePlus, Loader2, Users, WifiOff } from 'lucide-react';
import { Button, Card, EmptyState, StatusChip, TextArea, TextField } from '../ui';
import { copyFor, type Language } from '../i18n';
import { deadDomain, fileVerdictLine, inputCopy, messageVerdictLine, parentShare, redirectLine as redirectCopy, verdictLine } from '../i18n/check';
import { getAuthHeaders } from '../lib/api';
import supabase from '../lib/supabase';
import { renderReasons } from '../lib/reasons';
import { productLine } from '../constants/product-line';
import { isLabelOnlyPreview } from '../../scan-history';
import { hasCredentialOrLogin, matchScam, scamName, SCAM_SOURCE } from '../lib/scam-taxonomy';
import { readImage, type ImageRead } from '../lib/image-read';
import { identifyFile } from '../lib/file-identity';
import { detectWalletDemand, firstWalletAddress } from '../lib/wallet';
import { checkOffline, copyDateLabel, refreshOfflineCopy, storedCopy, type OfflineCopy } from '../lib/offline-filter';
import { REPORT_REASONS, formatMoneyTarget, looksLikeMoneyTarget, readMoneyTarget, type MoneyTarget } from '../lib/money-target';
import { moneyCopy } from '../lib/money-copy';
import { reportedNumberCopy } from '../lib/reported-number-copy';
import { formatDay, formatWhen } from '../lib/when';
import { verdictMeta, type CheckResult, type ScanRow, type ScanSignal, type Verdict } from '../lib/types';
import { isVerifiedDomain, isVerifiedExplanation } from '../lib/verdict-card';
import { ResultFeedback } from './ResultFeedback';
import { verdictFromScan } from '../lib/verdict-card';

function hostOfUrl(value: string): string {
  try {
    return new URL(value).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

interface CheckScreenProps {
  language: Language;
  history: ScanRow[];
  onChecked: () => Promise<void> | void;
  onOpenHistory: () => void;
  profile: any;
  /** The overview owns the page title, so it asks for the form alone. */
  showHeader?: boolean;
}

/**
 * The check screen. It keeps the whole check path exactly as it was (message,
 * wallet, phone or account, link, offline copy, picture) and changes only what
 * it looks like: the same answer, without the poster in front of it.
 */
export function CheckScreen({ language, history, onChecked, onOpenHistory, profile, showHeader = true }: CheckScreenProps) {
  const copy = copyFor(language);

  const [message, setMessage] = useState('');
  const [url, setUrl] = useState('');
  // The number the message arrived from, when the person chooses to give it.
  // Optional by design: the check works without it, and the inversion of the
  // official-numbers registry only has something to compare when it is filled.
  const [sender, setSender] = useState('');
  const [isChecking, setIsChecking] = useState(false);
  // A picture is read on the phone, then checked by the same two paths as text.
  const [imageBusy, setImageBusy] = useState(false);
  const [imagePercent, setImagePercent] = useState<number | null>(null);
  const [imageRead, setImageRead] = useState<ImageRead | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CheckResult | null>(null);

  const fields = inputCopy[language];

  // The offline copy lives on the device: refreshed once a day while online,
  // and shown on screen so an offline verdict is never mistaken for a live one.
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const [offlineCopy, setOfflineCopy] = useState<OfflineCopy | null>(storedCopy());
  const mc = moneyCopy(language);
  const reportedCopy = reportedNumberCopy(language);
  const [money, setMoney] = useState<{ target: MoneyTarget; display: string; count: number; firstAt: string | null; lastAt: string | null; reasons: Record<string, number>; reportedNumber: { report_count: number; category: string; score: number; active: boolean; multiple_reports: boolean; spoof_risk: boolean } | null; spoofRisk: boolean; spoofNote: string | null; official: { institution: string; institutionAr: string; purpose: string; purposeAr: string } | null } | null>(null);
  const [moneyError, setMoneyError] = useState<string | null>(null);

  // The public page sends people here with a value to report. It is the whole
  // funnel: they arrive from a search result, sign in if they have to, and the
  // report card is already open on the value they were reading about.
  useEffect(() => {
    if (!profile) return;
    const requested = new URLSearchParams(window.location.search).get('report');
    if (!requested) return;
    let cancelled = false;
    (async () => {
      try {
        const headers = await getAuthHeaders();
        const response = await fetch('/api/v1/money/check', {
          method: 'POST',
          headers,
          body: JSON.stringify({ value: requested }),
        });
        const data = await response.json().catch(() => ({}));
        if (cancelled || !response.ok || !data?.reports) return;
        setMoney({
          target: { kind: data.kind, value: data.value },
          display: data.display,
          count: Number(data.reports.count ?? 0),
          firstAt: data.reports.firstAt ?? null,
          lastAt: data.reports.lastAt ?? null,
          reasons: data.reports.reasons ?? {},
          reportedNumber: data.reportedNumber ?? null,
          // The server names the spoof risk on its own, so the card shows the
          // line even when the count is zero and a client can log the code.
          spoofRisk: Boolean(data.spoofRisk ?? data.reportedNumber?.spoof_risk),
          spoofNote: data.spoofNote ?? (data.reportedNumber?.spoof_risk ? 'PHONE_SPOOF_RISK' : null),
          official: data.official ?? null,
        });
        window.history.replaceState({}, '', window.location.pathname);
      } catch {
        // The page still works without the card.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [profile]);
  const [pickingReason, setPickingReason] = useState(false);
  const [reported, setReported] = useState(false);

  // The answer lands under a tall form. On a phone that meant a finished check
  // looked like nothing happened: the verdict sat below the fold and the only
  // change on screen was the spinner stopping.
  const outcomeRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!result && !money && !error) return;
    const node = outcomeRef.current;
    if (!node) return;
    const frame = requestAnimationFrame(() => {
      node.scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
    return () => cancelAnimationFrame(frame);
  }, [result, money, error]);

  useEffect(() => {
    refreshOfflineCopy().then((meta) => setOfflineCopy(meta)).catch(() => undefined);
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  const handleCheck = async (
    event: FormEvent,
    override?: { message?: string; url?: string; fromPicture?: boolean },
  ) => {
    event.preventDefault();
    if (isChecking) return;

    setError(null);
    setResult(null);

    // What was typed, or what the picture was read as. The rest of this function
    // does not know the difference, which is the point: one message path.
    const typedMessage = (override?.message ?? message).trim();
    const typedSender = sender.trim();
    const typedUrl = (override?.url ?? url).trim();
    // A picture check is the same check: what changes is only what the history
    // calls it, so the row can say "image" instead of "message" or "url".
    const fromPicture = override?.fromPicture === true;
    const submitted = typedMessage || typedUrl;
    const fromMessageField = typedMessage.length > 0;
    setMoney(null);
    setMoneyError(null);
    setReported(false);
    setPickingReason(false);

        // A pasted message is not a URL either. It is recognised by shape: several
      // words, no scheme, and long enough to be a sentence rather than a name.
      const looksLikeMessage =
        fromMessageField ||
        (!/^[a-z][a-z0-9+.-]*:\/\//i.test(submitted) &&
        submitted.trim().split(/\s+/).length >= 4 &&
        !firstWalletAddress(submitted));
      if (looksLikeMessage) {
        const headers = await getAuthHeaders();
        if (!headers.Authorization) { setError(copy.needAuth); return; }
        const response = await fetch('/api/v1/scans/analyze', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            contentType: 'message',
            content: submitted,
            language: { English: 'en', Arabic: 'ar', French: 'fr', Spanish: 'es', German: 'de', Dutch: 'nl' }[language] || 'en',
            ...(typedSender ? { sender: typedSender } : {}),
            ...(fromPicture ? { fromPicture: true } : {}),
          }),
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          // The server's sentence is written for an operator and arrives in
          // one language only; the screen gets the one written for the person.
          console.error('[Sussbury Scan]:', payload?.message || 'no message');
          setError(copy.serviceDown);
          // The card still has to know this was a message, so a failed call
          // renders the unsure card rather than a green one.
          setResult({ verdict: 'unknown', riskScore: null, reasons: [], notes: [], checkedAt: new Date(), url: submitted, kind: 'message', basis: 'rules' });
          return;
        }
        const ev = payload?.evidence ?? {};
        const messageSignals: ScanSignal[] = Array.isArray(ev.signals) ? ev.signals : [];
        // An unconfirmed message is not a safe one. The server answers "unknown"
        // when neither the rules nor the model could clear it, and that answer
        // must reach the card as itself, not as the green word.
        const messageVerdict = verdictFromScan(payload?.scan?.verdict);
        setResult({
          verdict: messageVerdict,
          riskScore: typeof payload?.scan?.riskScore === 'number' ? payload.scan.riskScore : null,
          riskLevel: typeof payload?.scan?.riskLevel === 'string' ? payload.scan.riskLevel : null,
          // Who decided. Only the model's own clear is a model basis, and only a
          // rule's clear may use the word safe.
          basis: payload?.scan?.verdictBasis === 'model' ? 'model' : 'rules',
          aiModel: payload?.ai?.model ?? null,
          // What the model layer did. A message the engine read and found
          // nothing in says that; one it could not read says it could not.
          aiStatus: typeof payload?.ai?.status === 'string' ? payload.ai.status : null,
          familyNotified: payload?.scan?.familyNotified === true,
          // A safe message says why it is safe, in the verdict line above, and
          // nothing else: a list under "سالم" repeats that sentence at best and
          // reads as an accusation at worst.
          reasons: (messageVerdict === 'dangerous' || messageVerdict === 'suspicious')
            ? renderReasons(messageSignals.filter((s) => s.severity !== 'info' || s.code === 'MSG_LINK'), language, 3)
            : [],
          notes: [],
          checkedAt: new Date(),
          url: submitted.length > 80 ? `${submitted.slice(0, 77)}…` : submitted,
          signals: messageSignals,
          kind: 'message',
          phone: payload?.evidence?.phone ?? null,
          reportedNumber: payload?.evidence?.reportedNumber ?? null,
        });
        return;
      }

      // A bare wallet address is not a URL: it has no host to fetch. It gets its
      // own path, which says what is knowable and what is not.
      // A bare address, or an address with the language that makes it a scam
      // around it, both go to the wallet path: the address is the subject either
      // way, and the demand is what turns it into a finding.
      const walletHit = firstWalletAddress(submitted);
      const bareWallet = walletHit && (!/[\s/]/.test(submitted) || detectWalletDemand(submitted)) ? walletHit : null;
      if (bareWallet) {
        const headers = await getAuthHeaders();
        if (!headers.Authorization) { setError(copy.needAuth); return; }
        const response = await fetch('/api/v1/scans/analyze', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            contentType: 'wallet',
            content: submitted,
            language: { English: 'en', Arabic: 'ar', French: 'fr', Spanish: 'es', German: 'de', Dutch: 'nl' }[language] || 'en',
            ...(fromPicture ? { fromPicture: true } : {}),
          }),
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          // The server's sentence is written for an operator and arrives in
          // one language only; the screen gets the one written for the person.
          console.error('[Sussbury Scan]:', payload?.message || 'no message');
          setError(copy.serviceDown);
          setResult({ verdict: 'unknown', riskScore: null, reasons: [], notes: [], checkedAt: new Date(), url: submitted });
          return;
        }
        const ev = payload?.evidence ?? {};
        const walletSignals: ScanSignal[] = Array.isArray(ev.signals) ? ev.signals : [];
        setResult({
          verdict: payload?.scan?.verdict === 'suspicious' ? 'suspicious' : 'unknown',
          riskScore: typeof payload?.scan?.riskScore === 'number' ? payload.scan.riskScore : null,
          riskLevel: typeof payload?.scan?.riskLevel === 'string' ? payload.scan.riskLevel : null,
          reasons: renderReasons(walletSignals, language, 3),
          notes: [],
          checkedAt: new Date(),
          url: submitted,
          signals: walletSignals,
          kind: 'wallet',
        });
        return;
      }

    // A phone number or an account is not a link, so it is read before the URL
    // parser ever sees it: the person does not have to say which one they mean.
    const moneyTarget = readMoneyTarget(submitted);
    if (moneyTarget) {
      // A link is also a money target, because a link can be reported. But a
      // link is first of all a thing to scan, and the report table answering
      // "not now" must not be the end of the check: that is how pressing تحقق
      // on a plain address came back with nothing but a report error.
      setIsChecking(true);
      let handled = false;
      try {
        const headers = await getAuthHeaders();
        if (!headers.Authorization) {
          if (moneyTarget.kind !== 'link') {
            setError(copy.needAuth);
            handled = true;
          }
        } else {
          const response = await fetch('/api/v1/money/check', {
            method: 'POST',
            headers,
            body: JSON.stringify({ value: submitted }),
          });
          if (response.ok) {
            const data = await response.json();
            setMoney({
              target: moneyTarget,
              display: data?.display ?? formatMoneyTarget(moneyTarget),
              count: Number(data?.reports?.count ?? 0),
              firstAt: data?.reports?.firstAt ?? null,
              lastAt: data?.reports?.lastAt ?? null,
              reasons: data?.reports?.reasons ?? {},
              reportedNumber: data?.reportedNumber ?? null,
            });
            // A link still gets its scan: the report count is what people
            // said about it, the verdict is what the check found.
            handled = moneyTarget.kind !== 'link';
          } else if (moneyTarget.kind !== 'link') {
            setMoneyError(mc.failed);
            handled = true;
          }
        }
      } catch {
        if (moneyTarget.kind !== 'link') {
          setMoneyError(mc.failed);
          handled = true;
        }
      } finally {
        setIsChecking(false);
      }
      if (handled) return;
      // Not handled: it is a link, and it falls through to the scan below.
    }
    if (looksLikeMoneyTarget(submitted)) {
      setMoneyError(mc.invalid);
      return;
    }

    // People type www.google.com. A box that answers "enter a full link" to the
    // most obvious input in the world stops a stranger at the first interaction,
    // before anything has been checked. A scheme-less host is a link; it gets
    // https:// and is checked like any other.
    let parsed: URL;
    try {
      parsed = new URL(submitted);
    } catch {
      parsed = new URL(`https://${submitted}`);
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      parsed = new URL(`https://${submitted}`);
    }
    // A host needs a dot and nothing that cannot appear in one. "hello" is a word,
    // not a site, and it gets a refusal that says what to do.
    if (!/^[a-z0-9.-]+$/i.test(parsed.hostname) || !parsed.hostname.includes('.') || parsed.hostname.startsWith('.') || parsed.hostname.endsWith('.')) {
      setError(copy.invalidUrl);
      return;
    }

    setIsChecking(true);
    try {
      // With no connection there is no scan to run, but the device still holds
      // a copy of the known-bad list. A hit is dangerous from that copy; a miss
      // only means it is not in the copy, which is never the same as safe.
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        const host = parsed.hostname.toLowerCase();
        const local = await checkOffline(host);
        const when = copyDateLabel(local.state === 'no-copy' ? null : local.copy, language);
        if (local.state === 'hit') {
          setResult({
            verdict: 'dangerous',
            riskScore: null,
            reasons: [copy.offlineHit.replace('{date}', when)],
            notes: [copy.offlineNote],
            checkedAt: new Date(),
            url: submitted,
            signals: [{ code: 'LISTED_BLOCKLIST', severity: 'high' }],
          });
        } else if (local.state === 'miss') {
          setResult({
            verdict: 'unknown',
            riskScore: null,
            reasons: [copy.offlineMiss.replace('{date}', when)],
            notes: [copy.offlineNote],
            checkedAt: new Date(),
            url: submitted,
          });
        } else {
          setResult({
            verdict: 'unknown',
            riskScore: null,
            reasons: [copy.offlineNoCopy],
            notes: [],
            checkedAt: new Date(),
            url: submitted,
          });
        }
        return;
      }

      const headers = await getAuthHeaders();
      if (!headers.Authorization) {
        setError(copy.needAuth);
        return;
      }

      const languageCodeMap: Record<string, string> = {
        English: 'en',
        Arabic: 'ar',
        French: 'fr',
        Spanish: 'es',
        German: 'de',
        Dutch: 'nl',
      };

      const response = await fetch('/api/v1/scans/analyze', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          contentType: 'url',
          content: submitted,
          language: languageCodeMap[language] || 'en',
          ...(fromPicture ? { fromPicture: true } : {}),
        }),
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        if (payload?.code === 'DNS_NO_RECORD') {
          setResult({
            verdict: 'unknown',
            riskScore: null,
            reasons: [deadDomain[language]],
            notes: [],
            checkedAt: new Date(),
            url: submitted,
          });
          return;
        }
        setError(payload?.message || copy.serviceDown);
        setResult({ verdict: 'unknown', riskScore: null, reasons: [], notes: [], checkedAt: new Date(), url: submitted });
        return;
      }

      const data = await response.json();
      const scan = data?.scan ?? {};
      const evidence = data?.evidence ?? {};

      const verdict: Verdict =
        scan.verdict === 'safe' || scan.verdict === 'suspicious' || scan.verdict === 'dangerous'
          ? scan.verdict
          : 'unknown';

      // The WHY section has to explain the verdict, so it only carries signals
      // that argue for it. Informational ones, such as a registry that did not
      // answer, are context and go in the footnote instead: a missing
      // registration date is never the reason a site is called safe.
      const signals: ScanSignal[] = Array.isArray(evidence.signals) ? (evidence.signals as ScanSignal[]) : [];
      const supporting = signals.filter((signal) => signal.severity !== 'info');
      const informational = signals.filter((signal) => signal.severity === 'info' && signal.code !== 'NO_SIGNALS');

      let reasons: string[];
      let notes: string[] = [];
      if (verdict === 'unknown') {
        // Nothing was verified, so the informational lines ARE the explanation.
        reasons = renderReasons(
          signals.length > 0 ? signals : [{ code: 'PAGE_UNREACHABLE', severity: 'info' }],
          language,
          3,
        );
      } else if (verdict === 'safe') {
        // A safe verdict says why it is safe. A signal that reads like an
        // accusation under the word "safe" is worse than no reason at all: the
        // person is told both that the site is fine and that it is doing
        // something wrong, and they believe whichever half they read first.
        // When only the model found nothing, the reason cannot be the link
        // sentence: it names checks that did not run.
        reasons = [scan.verdictBasis === 'model' ? copy.noKnownSignReason : copy.whySafe];
        notes = renderReasons(informational, language, 2);
      } else if (supporting.length > 0) {
        reasons = renderReasons(supporting, language, 3);
        notes = renderReasons(informational, language, 2);
      } else {
        reasons = renderReasons([{ code: 'NO_SIGNALS', severity: 'info' }], language);
        notes = renderReasons(informational, language, 2);
      }

      setResult({
        verdict,
        riskScore: typeof scan.riskScore === 'number' ? scan.riskScore : null,
        riskLevel: typeof scan.riskLevel === 'string' ? scan.riskLevel : null,
        // Who decided. A green card with the word "safe" has to know whether a
        // rule cleared the message or only the model found nothing.
        basis: scan.verdictBasis === 'model' ? 'model' : 'rules',
        aiModel: data?.ai?.model ?? null,
        familyNotified: scan.familyNotified === true,
        signals,
        reasons: reasons.slice(0, 3),
        notes,
        checkedAt: new Date(),
        url: submitted,
        redirects: Array.isArray(evidence.redirects) ? (evidence.redirects as string[]) : [],
      });

      // Where the anger is: a dangerous verdict, and an address people can
      // report. The card asks; it does not insist.
      const reportTarget = readMoneyTarget(submitted);
      if (reportTarget && (verdict === 'dangerous' || verdict === 'suspicious')) {
        try {
          const auth = await getAuthHeaders();
          const reportResponse = await fetch('/api/v1/money/check', {
            method: 'POST',
            headers: auth,
            body: JSON.stringify({ value: submitted }),
          });
          const reportData = await reportResponse.json().catch(() => ({}));
          if (reportResponse.ok && reportData?.reports) {
            setMoney({
              target: { kind: reportData.kind, value: reportData.value },
              display: reportData.display,
              count: Number(reportData.reports.count ?? 0),
              firstAt: reportData.reports.firstAt ?? null,
              lastAt: reportData.reports.lastAt ?? null,
              reasons: reportData.reports.reasons ?? {},
              reportedNumber: reportData.reportedNumber ?? null,
            });
          }
        } catch {
          // A report card that cannot be built is left out; the verdict stands.
        }
      }

      // The family alert is raised by the server, in the analyze path, so a
      // client that forgets cannot skip it. The reply says whether it happened.

      setUrl('');
      setMessage('');
    } catch (err) {
      console.error('Link check failed:', err);
      setError(copy.serviceDown);
      setResult({ verdict: 'unknown', riskScore: null, reasons: [], notes: [], checkedAt: new Date(), url: submitted });
    } finally {
      setIsChecking(false);
      await onChecked();
    }
  };

  // A screenshot goes in, and one of the two existing paths runs: a QR code is a
  // link, and a picture of a message is the message. The text that was read is
  // shown before the verdict, so nothing is claimed that was not read.
  const handleImage = async (file: File | null | undefined) => {
    if (!file || isChecking || imageBusy) return;
    setError(null);
    setResult(null);
    setImageRead(null);
    setImageBusy(true);
    setImagePercent(null);
    try {
      // What the file is comes before what is inside it. A program with a photo's
      // name is answered here, and nothing opens it.
      const identity = await identifyFile(file);
      if (identity.dangerous) {
        setResult({
          verdict: 'dangerous',
          riskScore: 95,
          reasons: renderReasons(identity.findings as never, language, 3),
          notes: [],
          checkedAt: new Date(),
          url: file.name,
          signals: identity.findings as never,
          kind: 'file',
        });
        return;
      }
      const headers = await getAuthHeaders();
      if (!headers.Authorization) {
        setError(copy.needAuth);
        return;
      }
      const read = await readImage(file, headers.Authorization, (fraction) =>
        setImagePercent(Math.round(fraction * 100)),
      );
      if (read.kind === 'empty') {
        setError(
          read.reason === 'not-an-image'
            ? fields.imageWrongType
            : read.reason === 'reader-unavailable'
              ? fields.imageReaderDown
              : read.reason === 'too-big'
                ? fields.imageTooBig
                : read.reason === 'sign-in'
                  ? fields.imageSignIn
                  : read.reason === 'rate-limit'
                    ? fields.imageRateLimit
                    : read.reason === 'server'
                      ? fields.imageServer
                      : read.reason === 'format'
                        ? fields.imageFormat
                        : fields.imageUnreadable,
        );
        return;
      }
      setImageRead(read);
      if (read.kind === 'qr') {
        setMessage('');
        setUrl(read.url);
        await handleCheck({ preventDefault() {} } as FormEvent, { url: read.url, fromPicture: true });
        return;
      }
      setUrl('');
      setMessage(read.text);
      await handleCheck({ preventDefault() {} } as FormEvent, { message: read.text, fromPicture: true });
    } catch (err) {
      console.error('[Sussbury Image]:', err);
      setError(fields.imageUnreadable);
    } finally {
      setImageBusy(false);
      setImagePercent(null);
    }
  };

  const lines =
    result?.kind === 'message'
      ? messageVerdictLine[language]
      : result?.kind === 'file'
        ? fileVerdictLine[language]
        : verdictLine[language];
  const meta = result
    ? verdictMeta(result.verdict, result.riskLevel, copy, lines, result.kind ?? 'url', result.basis ?? 'rules', result.aiStatus ?? null, isVerifiedDomain(result.signals))
    : null;
  // The taxonomy line is an argument, not decoration: it appears only on a
  // dangerous verdict whose findings name a category. Everywhere else, nothing.
  // The citation says what this kind of page costs people, so it only appears
  // where a page like that was actually seen: a credential ask, a login wall, a
  // card field. A message that merely carries a link gets no citation.
  const scam =
    result && result.verdict === 'dangerous' && hasCredentialOrLogin(result.signals ?? [])
      ? matchScam(result.signals ?? [])
      : null;
  // The number in the message, when there was one: one sentence, and never a
  // reason for the verdict. A channel an institution publishes does not prove
  // who sent the message, and a number we do not hold does not prove anything
  // against it.
  // Nothing accusatory sits under a safe card: a number we hold no entry for
  // is a hint that decided nothing, and under a safe verdict it reads as doubt.
  const phoneLine = result?.phone && result.verdict !== 'safe'
    ? renderReasons([{ code: result.phone.code, severity: 'info', params: result.phone.params }], language, 1)[0]
    : null;

  // Where a link lands, when it went somewhere else first. The engine already
  // follows the chain; this is the one sentence that shows it.
  const redirectLine = (() => {
    const hops = result?.redirects ?? [];
    if (!result || hops.length === 0) return null;
    const from = hostOfUrl(result.url);
    const to = hostOfUrl(hops[hops.length - 1]);
    if (!from || !to || from === to) return null;
    const words = redirectCopy[language];
    return (result.verdict === 'unknown' ? words.unread : words.line)
      .replace('{from}', from)
      .replace('{to}', to);
  })();

  // The message to the parent, and the WhatsApp box that carries it. The app
  // never sends it: the person reads it, edits it if they want, and sends it.
  const share = parentShare[language];
  const waHref =
    result && (result.verdict === 'dangerous' || result.verdict === 'suspicious')
      ? `https://wa.me/?text=${encodeURIComponent(result.verdict === 'dangerous' ? share.dangerous : share.suspicious)}`
      : null;


  const submitLabel = isChecking
    ? copy.checking
    : message.trim() !== ''
      ? copy.button
      : url.trim() === ''
        ? mc.checkNeutral
        : readMoneyTarget(url.trim())
          ? (readMoneyTarget(url.trim())?.kind === 'account'
              ? mc.checkAccount
              : readMoneyTarget(url.trim())?.kind === 'link'
                ? copy.button
                : mc.checkPhone)
          : looksLikeMoneyTarget(url.trim())
            ? mc.checkNeutral
            : copy.button;

  return (
    <div className="mx-auto w-full max-w-[760px] space-y-4">
      {showHeader ? (
        <header className="space-y-1.5">
          <h1 className="text-[20px] font-semibold leading-tight tracking-[-0.01em] text-ink sm:text-[26px]">
            {copy.title}
          </h1>
          <p className="max-w-[64ch] text-[13px] leading-relaxed text-muted">{productLine(language)}</p>
        </header>
      ) : null}

      <form onSubmit={handleCheck} className="space-y-3 rounded-[var(--r-lg)] border border-line bg-surface p-3.5 shadow-[var(--shadow-card)] sm:p-5">
        <TextArea
          id="check-message"
          label={fields.messageLabel}
          placeholder={fields.messagePlaceholder}
          hint={fields.messagePrivacy}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          rows={2}
        />

        <TextField
          id="check-sender"
          label={fields.senderLabel}
          placeholder={fields.senderPlaceholder}
          hint={fields.senderHint}
          value={sender}
          onChange={(event) => setSender(event.target.value)}
          inputMode="tel"
          autoComplete="off"
          spellCheck={false}
          dir="ltr"
        />

        <TextField
          id="check-link"
          label={fields.linkLabel}
          placeholder={copy.placeholder}
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          dir="ltr"
        />

        <Button type="submit" variant="primary" size="lg" full loading={isChecking}>
          {isChecking ? copy.checking : submitLabel}
        </Button>

        <div className="space-y-1.5">
          <label
            htmlFor="check-image"
            className={`inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[var(--r-md)] border border-dashed border-line-strong px-3 text-[13px] font-medium text-muted transition-colors hover:border-accent hover:text-ink ${
              imageBusy ? 'opacity-70' : ''
            }`}
          >
            {imageBusy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ImagePlus className="h-4 w-4" aria-hidden="true" />}
            {imageBusy
              ? imagePercent === null
                ? fields.imageReading
                : fields.imageProgress.replace('{percent}', String(imagePercent))
              : fields.imageButton}
          </label>
          <input
            id="check-image"
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              void handleImage(file);
            }}
          />
          <p className="text-[11.5px] leading-relaxed text-faint">{fields.imageLimit}</p>
        </div>

        {message.trim() !== '' && url.trim() !== '' ? (
          <p className="text-[12px] leading-relaxed text-faint">{fields.both}</p>
        ) : null}

        <Button type="submit" variant="primary" size="lg" full loading={isChecking}>
          {isChecking ? copy.checking : submitLabel}
        </Button>
      </form>

      {!online ? (
        <div className="flex items-start gap-2.5 rounded-[var(--r-md)] border border-line bg-surface px-3.5 py-3 text-[12px] leading-relaxed text-warn-ink">
          <WifiOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {offlineCopy
              ? copy.offlineCopyLabel.replace('{date}', copyDateLabel(offlineCopy, language))
              : copy.offlineNoCopy}
          </span>
        </div>
      ) : null}

      {error ? (
        <div ref={outcomeRef} data-outcome="1" className="scroll-mt-24 rounded-[var(--r-md)] border border-danger/40 bg-danger-soft p-4">
          <p role="alert" className="text-[13.5px] leading-relaxed text-danger-ink">{error}</p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="mt-3"
            onClick={(event) => handleCheck(event as unknown as FormEvent)}
          >
            {copy.retry}
          </Button>
        </div>
      ) : null}

      {moneyError ? (
        <p role="alert" className="text-[12.5px] leading-relaxed text-danger-ink">{moneyError}</p>
      ) : null}

      {money ? (
        <Card className="space-y-3.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className={`text-[19px] font-semibold leading-tight ${money.reportedNumber ? 'text-warn-ink' : 'text-ink'}`}>
              {money.target.kind === 'phone' && money.reportedNumber?.active
                ? `${reportedCopy.spamLabel} · ${reportedCopy.spamCount(money.reportedNumber.report_count)}`
                : money.target.kind === 'phone'
                  ? reportedCopy.noCurrentReports
                  : money.count > 0 ? mc.yourReport : mc.yourReportNone}
            </p>
            <span className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-faint">
              {money.target.kind === 'phone' ? mc.phoneLabel : money.target.kind === 'link' ? mc.linkLabel : mc.accountLabel}
            </span>
          </div>
          <p style={{ unicodeBidi: 'plaintext' }} dir="ltr" className="break-all rounded-[var(--r-sm)] bg-surface-2 px-3 py-2 text-start text-[13px] text-muted">
            {money.display}
          </p>

          {/* A number an institution publishes is the answer to "is this really
              my bank?", and it is said before any report count: the registry
              knows whose number it is, which no count can. */}
          {money.official ? (
            <p data-reason="OFFICIAL_SENDER" className="text-[12.5px] leading-relaxed text-muted">
              {mc.officialLine
                .replace('{institution}', language === 'Arabic' ? money.official.institutionAr : money.official.institution)
                .replace('{purpose}', language === 'Arabic' ? money.official.purposeAr : money.official.purpose)}
            </p>
          ) : null}

          {money.target.kind === 'phone' && money.reportedNumber && money.reportedNumber.report_count > 0 ? (
            <div className="space-y-1">
              <p className="text-[12px] leading-relaxed text-muted">
                {reportedCopy.categoryLabel(money.reportedNumber.category)}
              </p>
              {money.reportedNumber.multiple_reports ? (
                <p className="text-[12px] font-medium leading-relaxed text-warn-ink">{reportedCopy.multipleReports}</p>
              ) : null}
              {money.spoofRisk || money.reportedNumber.spoof_risk ? (
                <p data-reason={money.spoofNote ?? 'PHONE_SPOOF_RISK'} className="text-[12px] leading-relaxed text-muted">
                  {reportedCopy.spoofRisk}
                </p>
              ) : null}
              <p className="text-[11.5px] leading-relaxed text-faint">{reportedCopy.spamCaveat}</p>
            </div>
          ) : null}

          {money.count > 0 ? (
            <>
              <p className="text-[12px] leading-relaxed text-faint">
                {mc.dates
                  .replace('{first}', money.firstAt ? formatDay(money.firstAt, language) : '—')
                  .replace('{last}', money.lastAt ? formatDay(money.lastAt, language) : '—')}
              </p>
              <p className="text-[12px] leading-relaxed text-faint">
                {mc.reasons.replace(
                  '{list}',
                  Object.entries(money.reasons)
                    .sort((a, b) => Number(b[1]) - Number(a[1]))
                    .slice(0, 2)
                    .map(([reason, n]) => `${mc.reasons_[reason] ?? reason} (${n})`)
                    .join(', '),
                )}
              </p>
            </>
          ) : money.target.kind === 'phone' && money.reportedNumber?.active ? null : (
            <p className="text-[12px] leading-relaxed text-faint">
              {money.target.kind === 'phone' ? reportedCopy.noCurrentReports : mc.noReportsNoteAccount}
            </p>
          )}

          {reported ? (
            <p className="text-[12.5px] font-medium text-safe-ink">
              {money.target.kind === 'phone' ? reportedCopy.sharedReportThanks : mc.thanks}
            </p>
          ) : pickingReason ? (
            <div className="space-y-2">
              {money.target.kind === 'phone' ? (
                <p className="rounded-[var(--r-sm)] bg-surface-2 px-3 py-2.5 text-[11.5px] leading-relaxed text-muted">
                  {reportedCopy.sharedReportNotice}
                </p>
              ) : null}
              <p className="text-[12px] text-faint">{mc.reasonPrompt}</p>
              <div className="flex flex-wrap gap-2">
                {REPORT_REASONS.map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    onClick={async () => {
                      try {
                        const headers = await getAuthHeaders();
                        const response = await fetch('/api/v1/money/report', {
                          method: 'POST',
                          headers,
                          body: JSON.stringify({ value: money.target.value, reason }),
                        });
                        const data = await response.json().catch(() => ({}));
                        if (response.ok) {
                          setReported(true);
                          setMoney((current) => current
                            ? { ...current, reportedNumber: data?.reportedNumber ?? current.reportedNumber }
                            : current);
                        } else {
                          setMoneyError(mc.failed);
                        }
                      } catch {
                        setMoneyError(mc.failed);
                      }
                      setPickingReason(false);
                    }}
                    className="min-h-[38px] rounded-[var(--r-sm)] border border-line-strong px-3 text-[12.5px] text-muted transition-colors hover:border-accent hover:text-ink"
                  >
                    {mc.reasons_[reason] ?? reason}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <Button type="button" variant="secondary" size="sm" onClick={() => setPickingReason(true)}>
              {mc.reportButton}
            </Button>
          )}

          <p className="text-[11.5px] leading-relaxed text-faint">
            {money.target.kind === 'link' ? mc.reportsAreNotVerdict : money.target.kind === 'phone' ? mc.disputePhone : mc.disputeAccount}
          </p>
        </Card>
      ) : null}

      {result && meta ? (
        <div ref={outcomeRef} data-outcome="1" className="scroll-mt-24 overflow-hidden rounded-[var(--r-lg)] border border-line bg-surface">
          <div className="space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-3">
              <StatusChip tone={meta.tone}>{meta.label}</StatusChip>
              {result.reportedNumber?.active ? (
                <span className="rounded-full border border-warn/30 bg-warn-soft px-2 py-0.5 text-[11px] font-semibold text-warn-ink">
                  {reportedCopy.spamLabel} · {reportedCopy.spamCount(result.reportedNumber.report_count)}
                  {result.reportedNumber.multiple_reports ? ` · ${reportedCopy.multipleReports}` : ''}
                </span>
              ) : null}
              {/* A finding a model produced is an estimate. The chip says what
                  was found and this says who found it, so a reading is never
                  dressed as a measurement. */}
              {meta.estimate ? (
                <span className="rounded-full border border-line px-2 py-0.5 text-[11px] text-muted">
                  {meta.estimate}
                </span>
              ) : null}
              {/* درجة الخطر is a rule measurement, so it appears only when a rule
                  found something to weigh. A card that found nothing carries no
                  number: a "0" under a green card is a measurement nobody made,
                  and it promises more than لا علامات خطر does. */}
              {result.riskScore !== null && (result.verdict === 'suspicious' || result.verdict === 'dangerous') ? (
                <span className="ms-auto text-[11.5px] text-faint">
                  {copy.score} <span className="tabular font-semibold text-ink">{result.riskScore}</span>
                </span>
              ) : null}
            </div>

            {meta.line ? <p className="text-[15.5px] font-medium leading-relaxed text-ink">{meta.line}</p> : null}

            {redirectLine ? <p className="text-[13px] leading-relaxed text-muted">{redirectLine}</p> : null}

            <p style={{ unicodeBidi: 'plaintext' }} dir="ltr" className="break-all text-[11.5px] text-faint">
              {result.url}
            </p>

            {result.reasons.length > 0 ? (
              <div className="space-y-2 border-t border-line pt-4">
                <p className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-faint">{copy.reasons}</p>
                <ul className="space-y-2">
                  {result.reasons.map((reason, index) => (
                    <li key={index} className="flex gap-2.5 text-[13.5px] leading-relaxed text-ink">
                      <span
                        aria-hidden="true"
                        className={`mt-[8px] h-1.5 w-1.5 shrink-0 rounded-full ${
                          meta.tone === 'danger' ? 'bg-danger' : meta.tone === 'safe' ? 'bg-safe' : 'bg-warn'
                        }`}
                      />
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {imageRead ? (
              <p className="rounded-[var(--r-sm)] bg-surface-2 px-3.5 py-2.5 text-[13px] leading-relaxed text-muted">
                {imageRead.kind === 'qr'
                  ? fields.imageReadQr.replace('{url}', imageRead.url)
                  : fields.imageReadText}
              </p>
            ) : null}

            {phoneLine ? (
              <p className="rounded-[var(--r-sm)] bg-surface-2 px-3.5 py-2.5 text-[13px] leading-relaxed text-muted">{phoneLine}</p>
            ) : null}

            {scam ? (
              <div className="space-y-1">
                <p className="text-[13.5px] leading-relaxed text-ink">{scamName(scam, language)}</p>
                <p dir="ltr" className="text-[11px] leading-relaxed text-faint">{SCAM_SOURCE}</p>
              </div>
            ) : null}

            {result.notes.length > 0 ? (
              <p className="text-[11.5px] leading-relaxed text-faint">
                <span className="font-medium">{copy.noteLabel}: </span>
                {result.notes.join(' ')}
              </p>
            ) : null}

            <div
              className={`space-y-1.5 rounded-[var(--r-md)] p-3.5 ${
                result.verdict === 'safe'
                  ? 'bg-accent-soft'
                  : result.verdict === 'dangerous'
                    ? 'bg-danger-soft'
                    : 'bg-warn-soft'
              }`}
            >
              <p className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-faint">{copy.nextSteps}</p>
              <p className="text-[13.5px] leading-relaxed text-ink">{meta.next}</p>
            </div>

            {/* Silent sharing is not acceptable: if the circle was told, the
                person is told that it was. */}
            {result.familyNotified ? (
              <p className="flex items-start gap-2 border-t border-line pt-4 text-[12.5px] leading-relaxed text-muted">
                <Users className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{copy.familyNotified}</span>
              </p>
            ) : null}

            <ResultFeedback
              copy={copy}
              language={language}
              verdict={result.verdict}
              content={result.url}
              kind={result.kind ?? 'url'}
              model={result.aiModel ?? 'rules-only'}
            />

            {waHref ? (
              <div className="space-y-1.5 border-t border-line pt-4">
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center rounded-[var(--r-md)] border border-line-strong bg-surface px-4 text-[13.5px] font-medium text-ink transition-colors hover:bg-surface-2"
                >
                  {share.button}
                </a>
                <p className="text-[11.5px] leading-relaxed text-faint">{share.hint}</p>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-faint">{copy.recent}</h2>
          {history.length > 0 ? (
            <Button type="button" variant="link" size="sm" onClick={onOpenHistory} className="min-h-0 px-0">
              {copy.viewAll}
            </Button>
          ) : null}
        </div>

        {history.length === 0 ? (
          <EmptyState title={copy.recentEmpty} />
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-[var(--r-lg)] border border-line bg-surface">
            {history.slice(0, 5).map((row) => {
              const rowMeta = verdictMeta(row.verdict, row.risk_level, copy, verdictLine[language], 'url', 'rules', null, isVerifiedExplanation(row.explanation));
              return (
                <li key={row.id} className="flex items-center gap-3 px-3.5 py-3">
                  <StatusChip tone={rowMeta.tone} size="sm">{rowMeta.label}</StatusChip>
                  <span className="min-w-0 flex-1">
                    <span dir="auto" className="block truncate text-[13px] text-ink">
                      {row.content_preview || '—'}
                    </span>
                    {isLabelOnlyPreview(row.content_preview) ? (
                      <span className="mt-0.5 block truncate text-[11px] text-faint">{copy.historyMessageNote}</span>
                    ) : null}
                  </span>
                  <span className="shrink-0 text-[11.5px] text-faint">{formatWhen(row.timestamp, language)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
