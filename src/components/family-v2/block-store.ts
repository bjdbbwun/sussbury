// Where the person's blocking decisions are kept.
//
// The score and the decision are pure modules; this file only remembers what the
// person chose: their level, and every block with its reason. It is kept on the
// device until the account table exists, and it says so on the screen rather
// than pretending to be synced.

import { DEFAULT_BLOCKING_LEVEL, type BlockRecord, type BlockingLevel } from '../../lib/block/block-decision';

const RECORDS_KEY = 'sussbury_blocks_v1';
const LEVEL_KEY = 'sussbury_block_level_v1';

export interface BlockStore {
  level: BlockingLevel;
  records: BlockRecord[];
}

const LEVELS: BlockingLevel[] = ['conclusive', 'strict', 'warn_only'];

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is BlockRecord {
  if (!value || typeof value !== 'object') return false;
  const row = value as Partial<BlockRecord>;
  return typeof row.number === 'string' && typeof row.blockedAt === 'string' && typeof row.score === 'number';
}

export function loadBlockStore(): BlockStore {
  const store = storage();
  if (!store) return { level: DEFAULT_BLOCKING_LEVEL, records: [] };
  let level: BlockingLevel = DEFAULT_BLOCKING_LEVEL;
  try {
    const saved = store.getItem(LEVEL_KEY);
    if (saved && (LEVELS as string[]).includes(saved)) level = saved as BlockingLevel;
  } catch {
    level = DEFAULT_BLOCKING_LEVEL;
  }
  let records: BlockRecord[] = [];
  try {
    const raw = store.getItem(RECORDS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) records = parsed.filter(isRecord);
  } catch {
    records = [];
  }
  return { level, records };
}

export function saveBlockStore(state: BlockStore): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(LEVEL_KEY, state.level);
    store.setItem(RECORDS_KEY, JSON.stringify(state.records));
  } catch {
    // A full or blocked storage is not a reason to lose the screen.
  }
}
