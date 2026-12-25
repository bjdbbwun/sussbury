// The person's own blocking controls.
//
// The algorithm proposes; this panel is where the person decides. The level is
// theirs, every block is listed with the reason it was blocked, one tap releases
// it, and a number they want gone they can add by hand. Nothing here blocks
// invisibly: a block that is not in this list does not exist.

import { useCallback, useEffect, useState } from 'react';
import type { Language } from '../../i18n';
import { Icon } from '../system/Icon';
import { familyCopy } from './copy';
import { loadBlockStore, saveBlockStore, type BlockStore } from './block-store';
import {
  LEVEL_RULES,
  manualBlock,
  releaseFromBlock,
  type BlockingLevel,
  type ConclusiveEvidence,
} from '../../lib/block/block-decision';

const C = {
  surface: 'var(--surface)',
  line: 'var(--line)',
  ink: 'var(--ink)',
  ink2: 'var(--muted)',
  ink3: 'var(--faint)',
  green: 'var(--accent)',
  danger: 'var(--danger-ink)',
};

const LEVELS: BlockingLevel[] = ['conclusive', 'strict', 'warn_only'];

export function BlockingPanel({ language }: { language: Language }) {
  const t = familyCopy(language);
  const [store, setStore] = useState<BlockStore>({ level: 'conclusive', records: [] });
  const [typed, setTyped] = useState('');
  const [bad, setBad] = useState(false);

  useEffect(() => {
    setStore(loadBlockStore());
  }, []);

  const write = useCallback((next: BlockStore) => {
    setStore(next);
    saveBlockStore(next);
  }, []);

  // A listing names the body that made it: "a list" is not a reason a person can
  // weigh. The feed id comes from the block record, and the labels here are the
  // same names the verdict card uses for those sources.
  const FEED_NAME: Record<string, string> = { cert_polska: 'CERT Polska' };
  const evidenceWord = (evidence: ConclusiveEvidence, feed?: string | null): string =>
    evidence === 'known_template' ? t.evTemplate
      : evidence === 'reported_network' ? t.evNetwork
        : evidence === 'authoritative_listing'
          ? t.evAuthoritative.replace('{feed}', FEED_NAME[String(feed ?? '')] ?? 'CERT Polska')
          : t.evOfficial;

  const levelLabel = (level: BlockingLevel): string =>
    level === 'conclusive' ? t.levelConclusive : level === 'strict' ? t.levelStrict : t.levelWarnOnly;

  const levelNote = (level: BlockingLevel): string =>
    level === 'conclusive' ? t.levelConclusiveSub : level === 'strict' ? t.levelStrictSub : t.levelWarnOnlySub;

  const addManual = () => {
    const number = typed.replace(/[^\d+]/g, '');
    if (number.replace(/\D/g, '').length < 6) {
      setBad(true);
      return;
    }
    setBad(false);
    setTyped('');
    write({
      ...store,
      records: [manualBlock(number, new Date().toISOString(), t.manualCategory), ...store.records],
    });
  };

  const release = (record: BlockStore['records'][number]) => {
    write({
      ...store,
      records: store.records.map((row) =>
        row.number === record.number && row.blockedAt === record.blockedAt
          ? releaseFromBlock(row, new Date().toISOString())
          : row,
      ),
    });
  };

  const active = store.records.filter((record) => record.releasedAt === null);

  return (
    <section className="space-y-3 rounded-[18px] p-4" style={{ background: C.surface, boxShadow: 'var(--shadow-card)' }}>
      <div>
        <h2 className="text-[15px] font-semibold" style={{ color: C.ink }}>{t.blockingTitle}</h2>
        <p className="mt-0.5 text-[12px]" style={{ color: C.ink2 }}>{t.blockingSub}</p>
      </div>

      <div className="space-y-2">
        {LEVELS.map((level) => {
          const chosen = store.level === level;
          return (
            <button
              key={level}
              type="button"
              onClick={() => write({ ...store, level })}
              className="w-full rounded-[14px] p-3 text-start"
              style={{
                background: chosen ? 'var(--accent-soft)' : 'transparent',
                border: `1px solid ${chosen ? 'var(--accent)' : C.line}`,
              }}
            >
              <span className="flex items-center gap-2">
                <Icon name={chosen ? 'check_circle' : 'shield'} size={15} color={chosen ? C.green : C.ink3} />
                <span className="text-[13.5px] font-medium" style={{ color: C.ink }}>{levelLabel(level)}</span>
              </span>
              <span className="mt-0.5 block text-[11.5px] leading-relaxed" style={{ color: C.ink2 }}>
                {levelNote(level)}
              </span>
            </button>
          );
        })}
      </div>

      <div>
        <p className="text-[12.5px] font-medium" style={{ color: C.ink }}>{t.blockListTitle}</p>
        {/* A guardian must not read «الحجب» here and believe the family's calls
            are being stopped: on the web this list is a record, and the phone
            app is what actually blocks. Saying it once, plainly, is the honest
            version of shipping it. */}
        <p className="mt-0.5 text-[11px]" style={{ color: C.ink3 }}>{t.blockingWhereNote}</p>
        {active.length === 0 ? (
          <p className="mt-1 text-[12px]" style={{ color: C.ink2 }}>{t.noBlocks}</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {active.map((record) => (
              <li
                key={`${record.number}-${record.blockedAt}`}
                className="rounded-[12px] p-2.5"
                style={{ border: `1px solid ${C.line}` }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span dir="ltr" className="text-[13px] font-medium" style={{ color: C.ink }}>{record.number}</span>
                  <button type="button" onClick={() => release(record)} className="text-[12px] font-medium" style={{ color: C.green }}>
                    {t.unblockAction}
                  </button>
                </div>
                <p className="mt-0.5 text-[11.5px]" style={{ color: C.ink2 }}>
                  {record.source === 'manual'
                    ? record.category || t.manualCategory
                    : `${record.category || t.manualCategory} · ${t.blockScore.replace('{score}', String(record.score))}`}
                </p>
                {record.evidence.length > 0 ? (
                  <p className="text-[11px]" style={{ color: C.ink3 }}>
                    {t.evidenceLabel}: {record.evidence.map((item) => evidenceWord(item, record.evidenceSource)).join('، ')}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <p className="text-[12.5px] font-medium" style={{ color: C.ink }}>{t.manualTitle}</p>
        <div className="mt-1 flex items-center gap-2">
          <input
            dir="ltr"
            inputMode="tel"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            placeholder={t.manualPlaceholder}
            className="min-w-0 flex-1 rounded-[12px] px-3 py-2 text-[13px] outline-none"
            style={{ background: 'var(--surface-2)', border: `1px solid ${bad ? C.danger : C.line}`, color: C.ink }}
          />
          <button
            type="button"
            onClick={addManual}
            className="rounded-[12px] px-3 py-2 text-[12.5px] font-medium"
            style={{ background: 'var(--accent)', color: 'var(--on-accent, #fff)' }}
          >
            {t.blockAction}
          </button>
        </div>
        {bad ? <p className="mt-1 text-[11.5px]" style={{ color: C.danger }}>{t.invalidNumber}</p> : null}
        <p className="mt-1 text-[11px]" style={{ color: C.ink3 }}>
          {t.levelRule.replace('{score}', String(LEVEL_RULES.conclusive.blockAt))} · {t.savedNote}
        </p>
      </div>
    </section>
  );
}
