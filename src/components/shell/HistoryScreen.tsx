// History: one clean list. The filter is a row of chips that count the rows
// they would show, so a chip never promises a row that is not there.

import { Icon } from '../../components/system/Icon';
import { useRef, useState } from 'react';
import { languageCode, type Language } from '../../i18n';
import { Button, Dialog } from '../../ui';
import { Card, VerdictChip } from './AppFrame';
import { shellCopy, isKindWord, withCount, type Tone } from './copy';
import { copyText, copyWords } from '../../lib/copy-text';
import { linkForDisplay, looksLikeAddress } from '../../lib/host-display';

export interface HistoryItem {
  id: string;
  preview: string;
  /** Why the engine gave this verdict, in one sentence. The message itself is
      not stored, so this is what tells two message checks apart. */
  reason?: string;
  /** Marked by the person to keep. */
  saved?: boolean;
  tone: Tone;
  label: string;
  time: string;
  kind: 'url' | 'message' | 'wallet' | 'image' | 'phone';
}

export interface HistoryProps {
  language: Language;
  /** The four verdict words, taken from the one table the engine writes them in. */
  words: { safe: string; suspicious: string; dangerous: string; unknown: string };
  rows: HistoryItem[];
  onExport: () => void;
  onClear: () => void;
  onCheck: () => void;
}

// The sheet's own name, in the six languages the app speaks.
const DETAIL_TITLE: Record<string, string> = {
  Arabic: 'تفاصيل الفحص',
  English: 'Check details',
  French: 'Détails',
  Spanish: 'Detalles',
  German: 'Details',
  Dutch: 'Details',
};

const KIND_ICON = { url: 'link', message: 'chat', wallet: 'wallet', image: 'image', phone: 'call' } as const;

// The icon wears the verdict's colour, the same three tones used everywhere.
const ROW_SKIN: Record<string, { ink: string; soft: string }> = {
  dangerous: { ink: 'var(--danger-ink)', soft: 'var(--danger-soft)' },
  suspicious: { ink: 'var(--warn-ink)', soft: 'var(--warn-soft)' },
  safe: { ink: 'var(--safe-ink)', soft: 'var(--safe-soft)' },
  unknown: { ink: 'var(--muted)', soft: 'var(--surface-2)' },
};
type Filter = 'all' | 'safe' | 'suspicious' | 'dangerous' | 'unknown';

export function HistoryScreen({ language, words, rows, onExport, onClear, onCheck }: HistoryProps) {
  const copy = shellCopy(language);
  const [filter, setFilter] = useState<Filter>('all');
  const [confirm, setConfirm] = useState(false);
  // A long press on a row copies the value it was checked on, which is how a
  // person sends that number to someone who can help.
  const [copiedId, setCopiedId] = useState<string | null>(null);
  // A tap on a row opens what the row holds. The long press still copies the
  // value; a short press that never reached the copy timer is a tap.
  const [detail, setDetail] = useState<HistoryItem | null>(null);
  const longPressed = useRef(false);
  // The copy words are keyed by code ('ar', 'en'), not by the language name.
  const copyLabels = copyWords(languageCode(language));
  const pressTimer = useRef<number | null>(null);
  const startPress = (row: HistoryItem) => {
    const value = (row.preview || '').trim();
    longPressed.current = false;
    if (!value) return;
    pressTimer.current = window.setTimeout(async () => {
      longPressed.current = true;
      if (await copyText(value)) {
        setCopiedId(row.id);
        window.setTimeout(() => setCopiedId(null), 1600);
      }
    }, 550);
  };
  const endPress = () => {
    if (pressTimer.current) {
      window.clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  };
  /** A tap: the press ended before the copy timer fired. */
  const openRow = (row: HistoryItem) => {
    if (longPressed.current) {
      longPressed.current = false;
      return;
    }
    setDetail(row);
  };

  const counts = {
    all: rows.length,
    safe: rows.filter((row) => row.tone === 'safe').length,
    suspicious: rows.filter((row) => row.tone === 'suspicious').length,
    dangerous: rows.filter((row) => row.tone === 'dangerous').length,
    unknown: rows.filter((row) => row.tone === 'unknown').length,
  };
  const shown = filter === 'all' ? rows : rows.filter((row) => row.tone === filter);
  const kindLabelOf = (kind: HistoryItem['kind']) =>
    kind === 'url' ? copy.history.kindUrl
      : kind === 'wallet' ? copy.history.kindWallet
        : kind === 'image' ? copy.history.kindImage
          : kind === 'phone' ? copy.history.kindPhone
            : copy.history.kindMessage;

  const filters: { id: Filter; label: string }[] = [
    { id: 'all', label: copy.history.all },
    { id: 'safe', label: words.safe },
    { id: 'suspicious', label: words.suspicious },
    { id: 'dangerous', label: words.dangerous },
    // Every verdict the list can hold has a chip, so no row is unreachable.
    { id: 'unknown', label: words.unknown },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[12.5px]" style={{ color: 'var(--nb-muted)' }}>
          {withCount(counts.all, language, 'checks')}
        </p>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onExport}
            disabled={rows.length === 0}
            className="inline-flex h-9 items-center gap-1.5 rounded-[11px] px-2.5 text-[12px] disabled:cursor-not-allowed disabled:opacity-30"
            style={{ background: 'var(--nb-panel)', border: '1px solid var(--nb-border)', color: 'var(--nb-muted)' }}
          >
            <Icon name="download" size={13} aria-hidden="true"  />
            {copy.history.export}
          </button>
          <button
            type="button"
            onClick={() => setConfirm(true)}
            disabled={rows.length === 0}
            className="inline-flex h-9 items-center gap-1.5 rounded-[11px] px-2.5 text-[12px] disabled:cursor-not-allowed disabled:opacity-30"
            style={{ background: 'var(--nb-panel)', border: '1px solid var(--nb-border)', color: 'var(--danger-ink)' }}
          >
            <Icon name="delete" size={13} aria-hidden="true"  />
            {copy.history.clear}
          </button>
        </div>
      </div>

      {/* Every verdict chip is on screen at once: a filter a person has to
          scroll sideways to find is a filter they never use. */}
      <div className="flex flex-wrap gap-2">
        {filters.map((item) => {
          const on = filter === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] transition-colors duration-150"
              style={{
                background: on ? 'var(--nb-accent-soft)' : 'var(--nb-panel)',
                border: `1px solid ${on ? 'var(--nb-accent)' : 'var(--nb-border)'}`,
                color: on ? 'var(--nb-accent)' : 'var(--nb-muted)',
              }}
            >
              {item.label}
              <span className="tabular-nums text-[11px]" style={{ color: on ? 'var(--nb-accent)' : 'var(--nb-faint)' }}>
                {counts[item.id]}
              </span>
            </button>
          );
        })}
      </div>

      {detail ? (
        <Dialog
          open
          onClose={() => setDetail(null)}
          title={DETAIL_TITLE[language] ?? DETAIL_TITLE.ar}
          description={[kindLabelOf(detail.kind), detail.time].filter(Boolean).join('  ')}
          closeLabel={copy.settings.close}
        >
          <div className="space-y-3">
            {/* The verdict is a label, not a control: it sits at the top with the
                value, and the only button on the sheet is the copy. */}
            <span
              className="sys-pill inline-flex"
              style={{
                color: ROW_SKIN[detail.tone]?.ink ?? ROW_SKIN.unknown.ink,
                background: ROW_SKIN[detail.tone]?.soft ?? ROW_SKIN.unknown.soft,
                borderColor: ROW_SKIN[detail.tone]?.ink ?? ROW_SKIN.unknown.ink,
              }}
            >
              {detail.label}
            </span>
            <p className="text-[14px] leading-relaxed" style={{ color: 'var(--nb-text)', overflowWrap: 'anywhere' }} dir="auto">
              {detail.preview || kindLabelOf(detail.kind)}
            </p>
            {detail.reason ? (
              <p className="text-[13px] leading-relaxed" style={{ color: 'var(--nb-muted)' }}>{detail.reason}</p>
            ) : null}
            {detail.preview ? (
              <button
                type="button"
                onClick={() => void copyText(detail.preview)}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[12px] text-[13.5px]"
                style={{ background: 'var(--nb-panel)', border: '1px solid var(--nb-border)', color: 'var(--nb-text)' }}
              >
                <Icon name="content_copy" size={16} />
                {copyLabels.copy}
              </button>
            ) : null}
          </div>
        </Dialog>
      ) : null}

      {rows.length === 0 ? (
        <Card>
          <div className="px-5 py-10 text-center">
            <p className="text-[15px] font-semibold">{copy.history.empty}</p>
            <p className="mx-auto mt-1.5 max-w-[280px] text-[12.5px] leading-relaxed" style={{ color: 'var(--nb-muted)' }}>
              {copy.history.emptyBody}
            </p>
            <Button variant="primary" className="mt-4" onClick={onCheck}>
              {copy.history.goCheck}
            </Button>
          </div>
        </Card>
      ) : (
        <Card>
          <ul>
            {shown.map((row, index) => {
              // One type per row. The chip is the one place the type is said, so
              // a preview that is only a type word (in any language) is not a
              // preview: the row keeps the chip and drops the word.
              const kindText =
                row.kind === 'url'
                  ? copy.history.kindUrl
                  : row.kind === 'wallet'
                    ? copy.history.kindWallet
                    : row.kind === 'image'
                      ? copy.history.kindImage
                      : row.kind === 'phone'
                        ? copy.history.kindPhone
                        : copy.history.kindMessage;
              const previewText = (row.preview || '').trim();
              // The title is the identity of the thing that was checked, never a
              // sentence about it: a host reads as a host, and two rows can only
              // share a title when they are the same domain. A message keeps no
              // text (scan-history.ts says why), so its title is the neutral
              // word for what it is.
              const isHost = looksLikeAddress(previewText);
              const mainText = isHost ? previewText : previewText && !isKindWord(previewText) ? previewText : kindText;
              // One line under the title, and only one thing on it: when.
              const secondLine = '';
              return (
                <li
                  key={row.id}
                  className="sys-row"
                  style={index > 0 ? { borderTop: '1px solid var(--nb-border)' } : undefined}
                  onPointerDown={() => startPress(row)}
                  onPointerUp={() => {
                    endPress();
                    openRow(row);
                  }}
                  onPointerLeave={endPress}
                  onPointerCancel={endPress}
                  onContextMenu={(event) => {
                    event.preventDefault();
                    void startPress(row);
                  }}
                >
                  <span
                    className="sys-avatar"
                    style={{ background: ROW_SKIN[row.tone]?.soft ?? ROW_SKIN.unknown.soft, color: ROW_SKIN[row.tone]?.ink ?? ROW_SKIN.unknown.ink }}
                  >
                    <Icon name={KIND_ICON[row.kind] ?? 'chat'} size={22} />
                  </span>
                  <span className="sys-row-text">
                    {/* A host is the identity of the row, so it is never cut
                        with an ellipsis: it wraps onto a second line and keeps
                        its whole name. */}
                    <span
                      className="sys-row-title"
                      dir="auto"
                      style={isHost ? { whiteSpace: 'normal', wordBreak: 'normal', overflowWrap: 'normal', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', fontSize: 'var(--fs-lead)', lineHeight: 1.3 } : undefined}
                    >
                      {isHost ? linkForDisplay(mainText || kindText) : mainText || kindText}
                    </span>
                    <span className="sys-row-sub" style={{ display: 'flex', gap: 6, alignItems: 'baseline' }}>
                      <span style={{ flexShrink: 0 }}>{row.time}</span>
                      {copiedId === row.id ? <span style={{ flexShrink: 0 }}>{copyLabels.copied}</span> : null}
                    </span>
                  </span>
                  <span
                    className="sys-pill"
                    style={{
                      color: ROW_SKIN[row.tone]?.ink ?? ROW_SKIN.unknown.ink,
                      borderColor: ROW_SKIN[row.tone]?.ink ?? ROW_SKIN.unknown.ink,
                      background: ROW_SKIN[row.tone]?.soft ?? ROW_SKIN.unknown.soft,
                    }}
                  >
                    {row.label}
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={copy.history.clear}
        description={copy.history.clearWarn}
        closeLabel={copy.settings.close}
        tone="danger"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(false)}>
              {copy.family.cancel}
            </Button>
            {/* Red, not green: this button deletes everything. */}
            <Button
              variant="danger"
              onClick={() => {
                setConfirm(false);
                onClear();
              }}
            >
              {copy.history.clear}
            </Button>
          </>
        }
      />
    </div>
  );
}
