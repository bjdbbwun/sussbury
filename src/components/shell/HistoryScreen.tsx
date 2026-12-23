// History: one clean list. The filter is a row of chips that count the rows
// they would show, so a chip never promises a row that is not there.

import { useRef, useState } from 'react';
import { Bookmark, Download, Image as ImageIcon, Link2, MessageSquare, Trash2, Wallet } from 'lucide-react';
import { type Language } from '../../i18n';
import { Button, Dialog } from '../../ui';
import { Card, VerdictChip } from './AppFrame';
import { shellCopy, isKindWord, withCount, type Tone } from './copy';
import { copyText, copyWords } from '../../lib/copy-text';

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
  kind: 'url' | 'message' | 'wallet' | 'image';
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

const KIND_ICON = { url: Link2, message: MessageSquare, wallet: Wallet, image: ImageIcon };

// The icon wears the verdict's colour, the same three tones used everywhere.
const ROW_SKIN: Record<string, { ink: string; soft: string }> = {
  dangerous: { ink: '#FF7A6B', soft: 'rgba(255,122,107,0.12)' },
  suspicious: { ink: '#F0B24A', soft: 'rgba(240,178,74,0.12)' },
  safe: { ink: '#4FDDA0', soft: 'rgba(79,221,160,0.12)' },
  unknown: { ink: '#AEB7B3', soft: 'rgba(174,183,179,0.10)' },
};
type Filter = 'all' | 'safe' | 'suspicious' | 'dangerous' | 'unknown';

export function HistoryScreen({ language, words, rows, onExport, onClear, onCheck }: HistoryProps) {
  const copy = shellCopy(language);
  const [filter, setFilter] = useState<Filter>('all');
  const [confirm, setConfirm] = useState(false);
  // A long press on a row copies the value it was checked on, which is how a
  // person sends that number to someone who can help.
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyLabels = copyWords(language);
  const pressTimer = useRef<number | null>(null);
  const startPress = (row: HistoryItem) => {
    const value = (row.preview || '').trim();
    if (!value) return;
    pressTimer.current = window.setTimeout(async () => {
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

  const counts = {
    all: rows.length,
    safe: rows.filter((row) => row.tone === 'safe').length,
    suspicious: rows.filter((row) => row.tone === 'suspicious').length,
    dangerous: rows.filter((row) => row.tone === 'dangerous').length,
    unknown: rows.filter((row) => row.tone === 'unknown').length,
  };
  const shown = filter === 'all' ? rows : rows.filter((row) => row.tone === filter);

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
            <Download size={13} aria-hidden="true" />
            {copy.history.export}
          </button>
          <button
            type="button"
            onClick={() => setConfirm(true)}
            disabled={rows.length === 0}
            className="inline-flex h-9 items-center gap-1.5 rounded-[11px] px-2.5 text-[12px] disabled:cursor-not-allowed disabled:opacity-30"
            style={{ background: 'var(--nb-panel)', border: '1px solid var(--nb-border)', color: 'var(--danger-ink)' }}
          >
            <Trash2 size={13} aria-hidden="true" />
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
              const Icon = KIND_ICON[row.kind] ?? MessageSquare;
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
                      : copy.history.kindMessage;
              const previewText = (row.preview || '').trim();
              const showPreview = previewText.length > 0 && !isKindWord(previewText);
              // A link row already says its domain, so the type chip would only
              // repeat it. Other rows keep the chip and get a second line that
              // tells them apart: the reason for the verdict, or the value.
              const showKind = row.kind !== 'url';
              const reasonText = (row.reason || '').trim();
              // The row leads with what it can say about the content: the value
              // checked, or the sentence the engine gave when no text is kept.
              const mainText = showPreview ? previewText : reasonText;
              const secondLine = showPreview && reasonText ? reasonText : '';
              return (
                <li
                  key={row.id}
                  className="flex items-start gap-3 px-4 py-3.5"
                  style={index > 0 ? { borderTop: '1px solid var(--nb-border)' } : undefined}
                >
                  <span
                    className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[11px]"
                    style={{ background: ROW_SKIN[row.tone]?.soft ?? ROW_SKIN.unknown.soft }}
                  >
                    <Icon size={15} strokeWidth={1.8} color={ROW_SKIN[row.tone]?.ink ?? ROW_SKIN.unknown.ink} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    {/* Whole sentences, never cut with an ellipsis: a reason a
                        person cannot finish reading is a reason not shown. */}
                    {mainText ? (
                      <p className="text-[13px] leading-relaxed" dir="auto">
                        {mainText}
                      </p>
                    ) : null}
                    {secondLine ? (
                      <p className="text-[11.5px] leading-relaxed" dir="auto" style={{ color: 'var(--nb-muted)' }}>
                        {secondLine}
                      </p>
                    ) : null}
                    <div
                      className="mt-1.5 flex flex-wrap items-center gap-2"
                      onPointerDown={() => startPress(row)}
                      onPointerUp={endPress}
                      onPointerLeave={endPress}
                      onPointerCancel={endPress}
                      onContextMenu={(event) => {
                        event.preventDefault();
                        void startPress(row);
                      }}
                    >
                      <VerdictChip tone={row.tone} label={row.label} />
                      {/* What was checked, as the server recorded it. The row
                          used to carry only an icon, so a picture and a
                          message looked the same in the list. */}
                      {showKind ? (
                        <span
                          className="rounded-full px-2 py-[2px] text-[10.5px]"
                          style={{ background: 'var(--nb-panel)', color: 'var(--nb-muted)', border: '1px solid var(--nb-border)' }}
                        >
                          {kindText}
                        </span>
                      ) : null}
                      {row.saved ? (
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2 py-[2px] text-[10.5px]"
                          style={{ background: 'var(--nb-accent-soft)', color: 'var(--nb-accent)' }}
                        >
                          <Bookmark size={10} strokeWidth={2} aria-hidden="true" />
                          {copy.history.savedMark}
                        </span>
                      ) : null}
                      <span className="text-[11px] tabular-nums" style={{ color: 'var(--nb-faint)' }}>
                        {row.time}
                      </span>
                      <span role="status" aria-live="polite" className="text-[11px]" style={{ color: 'var(--nb-accent)' }}>
                        {copiedId === row.id ? copyLabels.copied : ''}
                      </span>
                    </div>
                  </div>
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
