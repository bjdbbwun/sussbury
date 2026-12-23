// Reports: what actually happened, counted from the rows that exist.
//
// No score, no percentage of safety, no invented baseline. The ring is the
// split of the checks already in the history, the bars are the last seven days,
// and the line at the bottom is one thing the engine can honestly say - not a
// tip written for the sake of filling the card.

import type { ScanRow } from '../lib/types';
import { dotColour } from './shell/AppFrame';

const TONE_SKIN: Record<string, { ink: string; soft: string; border: string }> = {
  dangerous: { ink: '#FF7A6B', soft: 'rgba(255,122,107,0.12)', border: 'rgba(255,122,107,0.30)' },
  suspicious: { ink: '#F0B24A', soft: 'rgba(240,178,74,0.12)', border: 'rgba(240,178,74,0.30)' },
  safe: { ink: '#4FDDA0', soft: 'rgba(79,221,160,0.12)', border: 'rgba(79,221,160,0.30)' },
  unknown: { ink: '#AEB7B3', soft: 'rgba(174,183,179,0.10)', border: 'rgba(174,183,179,0.26)' },
};

type Lang = 'ar' | 'en' | 'fr' | 'es' | 'de' | 'nl';
const LANG: Record<string, Lang> = { Arabic: 'ar', English: 'en', French: 'fr', Spanish: 'es', German: 'de', Dutch: 'nl' };

const COPY: Record<Lang, {
  title: string; sub: string; split: string; week: string; tipTitle: string; tip: string;
  empty: string; emptySub: string; checks: (n: number) => string; day: (d: number) => string;
  kinds?: string; kindLabel?: Record<string, string>;
}> = {
  ar: {
    title: 'التقارير',
    sub: 'إحصاءات فحوصاتك',
    split: 'توزيع الفحوصات',
    week: 'آخر 7 أيام',
    tipTitle: 'نصيحة اليوم',
    tip: 'الحكم يأتي من الفحص وحده: قوائم الاحتيال المعروفة، وتاريخ تسجيل النطاق، وشهادة الاتصال، وما تطلبه الصفحة. وحين لا نجد دليلًا، فهذا ليس وعدًا بالأمان.',
    empty: 'لا توجد فحوصات بعد.',
    emptySub: 'افحص أول رابط أو رسالة، وستظهر الأرقام هنا من سجلك.',
    kinds: 'حسب النوع',
    kindLabel: { url: 'روابط', message: 'رسائل', image: 'صور', crypto_wallet: 'محافظ', other: 'أخرى' },
    checks: (n) => (n === 1 ? 'فحص واحد' : n === 2 ? 'فحصين' : n <= 10 ? `${n} فحوصات` : `${n} فحصًا`),
    day: (d) => ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'][d] ?? '',
  },
  en: {
    title: 'Reports',
    sub: 'What your checks add up to',
    split: 'How the checks split',
    week: 'Last 7 days',
    tipTitle: 'Today’s note',
    tip: 'The verdict comes from the check alone: known scam lists, domain age, the TLS certificate, and what the page asks for. When we find nothing, that is not a promise of safety.',
    empty: 'No checks yet.',
    emptySub: 'Check your first link or message and the numbers here come from your own history.',
    kinds: 'By kind',
    kindLabel: { url: 'Links', message: 'Messages', image: 'Images', crypto_wallet: 'Wallets', other: 'Other' },
    checks: (n) => `${n} check${n === 1 ? '' : 's'}`,
    day: (d) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d] ?? '',
  },
  fr: { title: 'Rapports', sub: 'Vos vérifications en chiffres', split: 'Répartition', week: '7 derniers jours', tipTitle: 'Note du jour', tip: 'Le verdict vient de la vérification seule : listes d’arnaques connues, âge du domaine, certificat, et ce que la page demande. Ne rien trouver n’est pas une promesse de sécurité.', empty: 'Aucune vérification.', emptySub: 'Vérifiez un premier lien et les chiffres viendront de votre historique.', checks: (n) => `${n} vérification${n === 1 ? '' : 's'}`, day: (d) => ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'][d] ?? '' },
  es: { title: 'Informes', sub: 'Tus comprobaciones en cifras', split: 'Reparto', week: 'Últimos 7 días', tipTitle: 'Nota de hoy', tip: 'El veredicto sale solo de la comprobación: listas de estafas conocidas, antigüedad del dominio, certificado y lo que pide la página. No encontrar nada no es una promesa de seguridad.', empty: 'Aún no hay comprobaciones.', emptySub: 'Comprueba un primer enlace y las cifras saldrán de tu historial.', checks: (n) => `${n} comprobación${n === 1 ? '' : 'es'}`, day: (d) => ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'][d] ?? '' },
  de: { title: 'Berichte', sub: 'Deine Prüfungen in Zahlen', split: 'Verteilung', week: 'Letzte 7 Tage', tipTitle: 'Hinweis des Tages', tip: 'Das Urteil kommt allein aus der Prüfung: bekannte Betrugslisten, Domainalter, Zertifikat und was die Seite verlangt. Nichts zu finden ist kein Sicherheitsversprechen.', empty: 'Noch keine Prüfungen.', emptySub: 'Prüfe einen ersten Link, dann kommen die Zahlen aus deinem Verlauf.', checks: (n) => `${n} Prüfung${n === 1 ? '' : 'en'}`, day: (d) => ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][d] ?? '' },
  nl: { title: 'Rapporten', sub: 'Je controles in cijfers', split: 'Verdeling', week: 'Laatste 7 dagen', tipTitle: 'Tip van vandaag', tip: 'Het oordeel komt alleen uit de controle: bekende scam-lijsten, domeinleeftijd, certificaat en wat de pagina vraagt. Niets vinden is geen belofte van veiligheid.', empty: 'Nog geen controles.', emptySub: 'Controleer een eerste link en de cijfers komen uit je geschiedenis.', checks: (n) => `${n} controle${n === 1 ? '' : 's'}`, day: (d) => ['Zo', 'Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za'][d] ?? '' },
};

export interface ReportsScreenProps {
  language: string;
  history: ScanRow[];
  words: { safe: string; suspicious: string; dangerous: string; unknown: string };
}

export function ReportsScreen({ language, history, words }: ReportsScreenProps) {
  const t = COPY[LANG[language] ?? 'ar'];

  const counts = { safe: 0, suspicious: 0, dangerous: 0, unknown: 0 };
  for (const row of history) {
    const verdict = String(row.verdict ?? '').toLowerCase();
    if (verdict === 'safe') counts.safe += 1;
    else if (verdict === 'suspicious') counts.suspicious += 1;
    else if (verdict === 'dangerous' || verdict === 'malicious') counts.dangerous += 1;
    else counts.unknown += 1;
  }
  const total = history.length;

  // Seven days, oldest first, counted from the same rows.
  const days: { label: string; count: number }[] = [];
  const today = new Date();
  for (let offset = 6; offset >= 0; offset -= 1) {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
    const next = new Date(day.getTime() + 86400000);
    const count = history.filter((row) => {
      const when = new Date(row.timestamp ?? row.created_at);
      return when >= day && when < next;
    }).length;
    days.push({ label: t.day(day.getDay()), count });
  }
  const peak = Math.max(1, ...days.map((day) => day.count));

  if (total === 0) {
    return (
      <div className="space-y-4 pb-6">
        <header>
                    <p className="text-[13px]" style={{ color: 'var(--nb-muted)' }}>{t.sub}</p>
        </header>
        <div className="rounded-[20px] p-6 text-center" style={{ background: 'var(--surface)', border: '1px solid var(--line)' }}>
          <p className="text-[15px] font-semibold">{t.empty}</p>
          <p className="mt-2 text-[13px] leading-[1.7]" style={{ color: 'var(--nb-muted)' }}>{t.emptySub}</p>
        </div>
      </div>
    );
  }

  const R = 54;
  const C = 2 * Math.PI * R;
  let offset = 0;
  const segments = (['dangerous', 'suspicious', 'safe', 'unknown'] as const)
    .filter((key) => counts[key] > 0)
    .map((key) => {
      const share = counts[key] / total;
      const seg = { key, length: share * C, offset };
      offset += share * C;
      return seg;
    });

  return (
    <div className="space-y-4">
      <header>
                <p className="text-[13px]" style={{ color: 'var(--nb-muted)' }}>{t.sub}</p>
      </header>

      <section className="rounded-[20px] p-4" style={{ background: 'var(--surface)', border: '1px solid var(--line)' }}>
        <p className="text-[12px]" style={{ color: 'var(--nb-faint)' }}>{t.split}</p>
        <div className="mt-3 flex items-center gap-5">
          <svg width="132" height="132" viewBox="0 0 132 132" role="img" aria-label={t.split}>
            <g transform="translate(66,66) rotate(-90)">
              <circle r={R} fill="none" stroke="var(--line)" strokeWidth="14" />
              {segments.map((seg) => (
                <circle
                  key={seg.key}
                  r={R}
                  fill="none"
                  stroke={TONE_SKIN[seg.key].ink}
                  strokeWidth="14"
                  strokeDasharray={`${seg.length} ${C - seg.length}`}
                  strokeDashoffset={-seg.offset}
                  strokeLinecap="butt"
                />
              ))}
            </g>
            <text x="66" y="62" textAnchor="middle" fill="var(--ink)" fontSize="26" fontWeight="700">{total}</text>
            <text x="66" y="82" textAnchor="middle" fill="var(--nb-faint)" fontSize="11">{t.checks(total)}</text>
          </svg>
          <ul className="flex-1 space-y-2">
            {(['dangerous', 'suspicious', 'safe', 'unknown'] as const).map((key) => (
              <li key={key} className="flex items-center gap-2 text-[12.5px]">
                <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: TONE_SKIN[key].ink }} />
                <span style={{ color: 'var(--nb-muted)' }}>{words[key]}</span>
                <span className="ms-auto tabular-nums" style={{ color: 'var(--ink)' }}>{counts[key]}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="rounded-[20px] p-4" style={{ background: 'var(--surface)', border: '1px solid var(--line)' }}>
        <p className="text-[12px]" style={{ color: 'var(--nb-faint)' }}>{t.week}</p>
        <div className="mt-3 flex h-[110px] items-end justify-between gap-2">
          {days.map((day, index) => (
            <div key={index} className="flex flex-1 flex-col items-center gap-1.5">
              <div className="flex h-[86px] w-full items-end">
                <div
                  className="w-full rounded-t-[6px]"
                  style={{
                    height: `${Math.max(4, (day.count / peak) * 86)}px`,
                    background: day.count > 0 ? 'var(--accent)' : 'var(--line)',
                  }}
                />
              </div>
              <span className="text-[10px]" style={{ color: 'var(--nb-faint)' }}>{day.label}</span>
            </div>
          ))}
        </div>
      </section>

      {t.kinds ? (<section className="rounded-[20px] p-4" style={{ background: 'var(--surface)', border: '1px solid var(--line)' }}>
        <p className="text-[12px]" style={{ color: 'var(--nb-faint)' }}>{t.kinds}</p>
        <ul className="mt-2 space-y-1.5">
          {(['url', 'message', 'image', 'crypto_wallet'] as const).map((kind) => {
            const count = history.filter((row) => (row.content_type ?? 'other') === kind).length;
            if (count === 0) return null;
            return (
              <li key={kind} className="flex items-center gap-2 text-[12.5px]">
                <span style={{ color: 'var(--nb-muted)' }}>{t.kindLabel?.[kind] ?? kind}</span>
                <span className="ms-auto tabular-nums" style={{ color: 'var(--ink)' }}>{count}</span>
              </li>
            );
          })}
        </ul>
      </section>) : null}

      <section className="rounded-[20px] p-4" style={{ background: 'var(--surface)', border: '1px solid var(--line)' }}>
        <p className="text-[13px] font-semibold">{t.tipTitle}</p>
        <p className="mt-1.5 text-[13px] leading-[1.75]" style={{ color: 'var(--nb-muted)' }}>{t.tip}</p>
      </section>
    </div>
  );
}
