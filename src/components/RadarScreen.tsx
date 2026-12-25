// The radar: what was reviewed, said plainly.
//
// One source: /api/v1/radar, which returns only rows a person moved to approved.
// Nothing on this screen is written by a feed, and nothing is written into the
// bundle either. A screen that shows entries the system does not have is a lie
// with a nice layout, so when the table is empty the screen says so and offers
// the one thing it can honestly offer: checking a message.
//
// Every entry says the same three things, because a warning that does not say
// what to do is only a fright: what the scam is, the mark that gives it away,
// and what to do next.

import { useEffect, useMemo, useState } from 'react';
import { isRtl, type Language } from '../i18n';
import { Icon } from './system/Icon';
import { Card } from './shell/AppFrame';
import { Dialog } from '../ui';

type Lang = 'ar' | 'en' | 'fr' | 'es' | 'de' | 'nl';
const LANG: Record<string, Lang> = { Arabic: 'ar', English: 'en', French: 'fr', Spanish: 'es', German: 'de', Dutch: 'nl' };

const COPY: Record<Lang, {
  search: string; fresh: string; empty: string; emptyBody: string; emptyCta: string;
  foot: string; failed: string; retry: string; what: string; tell: string; action: string;
  sources: string; close: string; ma: string; global: string; noResults: string;
}> = {
  ar: {
    search: 'ابحث في التنبيهات', fresh: 'جديد', empty: 'لا تنبيهات بعد',
    emptyBody: 'التنبيهات تُنشر بعد أن يراجعها إنسان. حين يصل أول تنبيه موثوق سيظهر هنا.',
    emptyCta: 'افحص رسالة أو رابطاً', foot: 'التنبيهات لا تظهر إلا بعد مراجعة إنسان.',
    failed: 'تعذّر تحميل التنبيهات الآن.', retry: 'أعد المحاولة',
    what: 'ما هي الحيلة', tell: 'كيف تعرفها', action: 'ماذا تفعل', sources: 'المصادر',
    close: 'إغلاق', ma: 'المغرب', global: 'عالمي', noResults: 'لا نتائج لهذا البحث.',
  },
  en: {
    search: 'Search the alerts', fresh: 'New', empty: 'No alerts yet',
    emptyBody: 'Alerts are published after a person reviews them. The first verified one will appear here.',
    emptyCta: 'Check a message or a link', foot: 'Alerts appear only after a person has reviewed them.',
    failed: 'The alerts could not be loaded.', retry: 'Try again',
    what: 'The trick', tell: 'How to spot it', action: 'What to do', sources: 'Sources',
    close: 'Close', ma: 'Morocco', global: 'Global', noResults: 'Nothing matches that search.',
  },
  fr: {
    search: 'Rechercher dans les alertes', fresh: 'Nouveau', empty: 'Aucune alerte pour l’instant',
    emptyBody: 'Les alertes sont publiées après relecture par une personne. La première alerte vérifiée apparaîtra ici.',
    emptyCta: 'Vérifier un message ou un lien', foot: 'Les alertes n’apparaissent qu’après relecture par une personne.',
    failed: 'Les alertes n’ont pas pu être chargées.', retry: 'Réessayer',
    what: 'L’astuce', tell: 'Comment la repérer', action: 'Que faire', sources: 'Sources',
    close: 'Fermer', ma: 'Maroc', global: 'Mondial', noResults: 'Aucun résultat pour cette recherche.',
  },
  es: {
    search: 'Buscar en las alertas', fresh: 'Nuevo', empty: 'Aún no hay alertas',
    emptyBody: 'Las alertas se publican después de que una persona las revise. La primera verificada aparecerá aquí.',
    emptyCta: 'Comprobar un mensaje o un enlace', foot: 'Las alertas solo aparecen después de que una persona las revise.',
    failed: 'No se pudieron cargar las alertas.', retry: 'Reintentar',
    what: 'El truco', tell: 'Cómo reconocerlo', action: 'Qué hacer', sources: 'Fuentes',
    close: 'Cerrar', ma: 'Marruecos', global: 'Global', noResults: 'Nada coincide con esa búsqueda.',
  },
  de: {
    search: 'Warnungen durchsuchen', fresh: 'Neu', empty: 'Noch keine Warnungen',
    emptyBody: 'Warnungen werden erst nach Prüfung durch einen Menschen veröffentlicht. Die erste geprüfte erscheint hier.',
    emptyCta: 'Nachricht oder Link prüfen', foot: 'Warnungen erscheinen erst nach Prüfung durch einen Menschen.',
    failed: 'Die Warnungen konnten nicht geladen werden.', retry: 'Erneut versuchen',
    what: 'Der Trick', tell: 'Woran du ihn erkennst', action: 'Was zu tun ist', sources: 'Quellen',
    close: 'Schließen', ma: 'Marokko', global: 'Weltweit', noResults: 'Dazu passt nichts.',
  },
  nl: {
    search: 'Zoek in de waarschuwingen', fresh: 'Nieuw', empty: 'Nog geen waarschuwingen',
    emptyBody: 'Waarschuwingen worden pas gepubliceerd nadat een mens ze heeft beoordeeld. De eerste beoordeelde verschijnt hier.',
    emptyCta: 'Een bericht of link controleren', foot: 'Waarschuwingen verschijnen pas na beoordeling door een mens.',
    failed: 'De waarschuwingen konden niet worden geladen.', retry: 'Opnieuw proberen',
    what: 'De truc', tell: 'Hoe je hem herkent', action: 'Wat je moet doen', sources: 'Bronnen',
    close: 'Sluiten', ma: 'Marokko', global: 'Wereldwijd', noResults: 'Niets gevonden.',
  },
};

/** A Latin run, isolated from the paragraph around it (LRI … PDI). */
const iso = (value: string) => `\u2066${value}\u2069`;

interface Row {
  key: string;
  title: string;
  source: string;
  date: string;
  region: 'MA' | 'GLOBAL';
  what: string;
  tell: string;
  action: string;
  sources: string[];
  fresh: boolean;
  icon: string;
}

/** The day a row was collected, in the language the screen is in. */
function collectedDate(value: string | null, locale: string): string {
  if (!value) return '';
  const when = new Date(value);
  if (Number.isNaN(when.getTime())) return String(value).slice(0, 10);
  try {
    return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(when);
  } catch {
    return when.toISOString().slice(0, 10);
  }
}

const TYPE_ICON: Record<string, string> = {
  bank_impersonation: 'shield', whatsapp_takeover: 'chat', investment_fraud: 'trending_up',
  pyramid_scheme: 'group', gov_impersonation: 'verified_user', delivery_scam: 'local_shipping',
  prize_scam: 'campaign', job_scam: 'person', sextortion: 'gpp_bad', phishing: 'link',
};

export function RadarScreen({ language, onCheck }: { language: Language; onCheck: () => void }) {
  const t = COPY[LANG[language] ?? 'en'];
  const rtl = isRtl(language);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<Row | null>(null);

  const load = async () => {
    setFailed(false);
    try {
      const { getAuthHeaders } = await import('../lib/api');
      const headers = await getAuthHeaders();
      const response = await fetch('/api/v1/radar', { headers });
      if (!response.ok) throw new Error(String(response.status));
      const payload = await response.json();
      const remote: Row[] = (Array.isArray(payload?.entries) ? payload.entries : []).map((entry: any) => ({
        key: `db-${entry.id}`,
        title: String(entry.title ?? ''),
        source: String(entry.source_name ?? ''),
        // The day it was collected, in the reader's own calendar. A row without a
        // date is still a row; it simply shows no date.
        date: collectedDate(entry.source_published_at ?? entry.reviewed_at ?? null, LANG[language] ?? 'ar'),
        region: 'GLOBAL' as const,
        what: String(entry.summary ?? ''),
        tell: Array.isArray(entry.warning_signs) ? entry.warning_signs.join(' ') : '',
        action: Array.isArray(entry.what_to_do) ? entry.what_to_do.join(' ') : '',
        sources: [String(entry.source_name ?? '')].filter(Boolean),
        fresh: Boolean(entry.reviewed_at) && Date.now() - new Date(entry.reviewed_at).getTime() < 7 * 24 * 60 * 60 * 1000,
        icon: TYPE_ICON[String(entry.scam_type ?? '')] ?? 'warning',
      }));
      setRows(remote);
    } catch {
      setFailed(true);
      // A failed fetch leaves nothing to show: the screen says it failed and
      // offers the retry, rather than filling the gap with something it does not
      // have.
      setRows(null);
    }
  };

  useEffect(() => { void load(); }, []);

  const shown = useMemo(() => {
    const all = rows ?? [];
    const needle = query.trim().toLowerCase();
    if (!needle) return all;
    return all.filter((row) => `${row.title} ${row.what} ${row.tell} ${row.source}`.toLowerCase().includes(needle));
  }, [rows, query]);

  return (
    <div className="space-y-4 pb-6" dir={rtl ? 'rtl' : 'ltr'}>
      <div className="flex items-center gap-2" style={{ background: 'var(--nb-panel)', border: '1px solid var(--nb-border)', borderRadius: 'var(--r-field)', padding: '0 12px' }}>
        <Icon name="search" size={18} style={{ color: 'var(--nb-faint)' }} />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t.search}
          aria-label={t.search}
          className="h-11 w-full bg-transparent text-[14px] outline-none"
          style={{ color: 'var(--nb-text)' }}
        />
      </div>

      {failed ? (
        <Card>
          <div className="px-5 py-6 text-center">
            <p className="text-[13px]" style={{ color: 'var(--nb-muted)' }}>{t.failed}</p>
            <button type="button" onClick={() => void load()} className="mt-3 inline-flex h-10 items-center gap-2 rounded-[12px] px-3 text-[13px]" style={{ background: 'var(--nb-panel)', border: '1px solid var(--nb-border)', color: 'var(--nb-text)' }}>
              <Icon name="refresh" size={16} />
              {t.retry}
            </button>
          </div>
        </Card>
      ) : null}

      {rows === null ? (
        <p className="px-1 text-[13px]" style={{ color: 'var(--nb-faint)' }}>…</p>
      ) : shown.length === 0 ? (
        <Card>
          <div className="px-5 py-10 text-center">
            <p className="text-[15px] font-semibold">{query.trim() ? t.noResults : t.empty}</p>
            {query.trim() ? null : (
              <p className="mx-auto mt-1.5 max-w-[290px] text-[12.5px] leading-relaxed" style={{ color: 'var(--nb-muted)' }}>{t.emptyBody}</p>
            )}
            <button type="button" onClick={onCheck} className="mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-[var(--r-field)] px-4 text-[14px] font-semibold" style={{ background: 'var(--nb-accent)', color: '#062018' }}>
              {t.emptyCta}
            </button>
          </div>
        </Card>
      ) : (
        <div style={{ background: 'var(--nb-panel)', border: '1px solid var(--nb-border)', borderRadius: 'var(--r-card)', overflow: 'hidden' }}>
          {shown.map((row, index) => (
            <button
              key={row.key}
              type="button"
              onClick={() => setOpen(row)}
              className="sys-row w-full"
              style={{ borderTop: index > 0 ? '1px solid var(--nb-border)' : undefined, background: 'transparent' }}
            >
              <span className="sys-avatar" style={{ background: 'var(--warn-soft)', color: 'var(--warn-ink)' }}>
                <Icon name={row.icon as never} size={22} />
              </span>
              <span className="sys-row-text">
                <span className="sys-row-title" style={{ whiteSpace: 'normal', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', lineHeight: 1.35 }}>{row.title}</span>
                {/* Two lines, not one string: a Latin source and an Arabic date in
                    the same line trade places, and the date loses its digits. */}
                <span className="sys-row-sub" style={{ display: 'block', whiteSpace: 'normal', overflow: 'visible', textOverflow: 'clip' }}>
                  {row.source ? (
                    <span dir="ltr" style={{ display: 'block', textAlign: 'start' }}>{iso(row.source)}</span>
                  ) : null}
                  {row.date ? <span style={{ display: 'block' }}>{row.date}</span> : null}
                </span>
              </span>
              {row.fresh ? (
                <span className="sys-pill" style={{ color: 'var(--nb-accent)', borderColor: 'var(--nb-accent)', background: 'var(--nb-accent-soft)' }}>{t.fresh}</span>
              ) : (
                <Icon name={rtl ? 'chevron_left' : 'arrow_forward'} size={18} style={{ color: 'var(--nb-faint)' }} />
              )}
            </button>
          ))}
        </div>
      )}

      <p className="px-1 text-[11.5px] leading-relaxed" style={{ color: 'var(--nb-faint)' }}>{t.foot}</p>

      <Dialog
        open={open !== null}
        onClose={() => setOpen(null)}
        title={open?.title ?? ''}
        description={open ? [open.region === 'MA' ? t.ma : t.global, open.date].filter(Boolean).join(' · ') : ''}
        closeLabel={t.close}
      >
        {open ? (
          <div className="space-y-4">
            {[
              { label: t.what, body: open.what },
              { label: t.tell, body: open.tell },
              { label: t.action, body: open.action },
            ].map((block) => (
              <div key={block.label}>
                <p className="text-[11.5px] font-semibold" style={{ color: 'var(--nb-faint)' }}>{block.label}</p>
                <p className="mt-1 text-[13.5px] leading-[1.85]" style={{ color: 'var(--nb-text)' }}>{block.body}</p>
              </div>
            ))}
            {open.sources.length > 0 ? (
              <div>
                <p className="text-[11.5px] font-semibold" style={{ color: 'var(--nb-faint)' }}>{t.sources}</p>
                <ul className="mt-1 space-y-1">
                  {open.sources.map((source) => (
                    <li key={source} className="text-[12px] leading-relaxed" style={{ color: 'var(--nb-muted)' }} dir="auto">
                      {iso(source)}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}
