// ---------------------------------------------------------------------------
// Where the brand templates come from.
//
// The seven pages the engine knows were a constant. A constant is a page nobody
// can add without a deploy, and this list changes between releases: a bank's
// sign-in page is captured, an old one moves, a vendor swaps its form. So the
// rows live in `brand_templates` and this reads them.
//
// The constant stays, and it is the fallback for one case only: the table is
// missing, empty, or the query fails. A scan must never lose its verdict because
// a table was not there yet, and a page that matches nothing is already reported
// as "no known structure", never as safe.
//
// What comes back says where it came from, so the caller can log a fallback
// instead of letting the engine quietly run on yesterday's pages.
// ---------------------------------------------------------------------------

import type { KnownTemplate, PageFingerprint } from './page-fingerprint.js';
import { BRAND_TEMPLATES } from './brand-templates.js';

/** The slice of the Supabase client this module needs. */
export interface TemplateStore {
  from: (table: string) => {
    select: (columns: string) => {
      eq: (column: string, value: unknown) => PromiseLike<{ data: unknown; error: { message?: string } | null }>;
    };
  };
}

export interface LoadedTemplates {
  templates: KnownTemplate[];
  /** Where they came from. "code" means the table did not answer. */
  source: 'database' | 'code';
  /** Why the fallback was used, when it was. */
  reason?: string;
}

const CACHE_TTL_MS = 5 * 60 * 1000;

let cache: { at: number; value: LoadedTemplates } | null = null;

/** For tests, and for a deliberate refresh after a capture. */
export function resetBrandTemplateCache(): void {
  cache = null;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

/** The fingerprint a row carries, or null when it is not one the matcher can use. */
function readFingerprint(value: unknown): PageFingerprint | null {
  const raw = value as Partial<PageFingerprint> | null;
  if (!raw || typeof raw !== 'object') return null;
  const { forms, actions, types, names, buttons, titleWords } = raw;
  if (typeof forms !== 'number' || !Number.isFinite(forms) || forms < 0) return null;
  if (typeof titleWords !== 'number' || !Number.isFinite(titleWords) || titleWords < 0) return null;
  if (!isStringArray(actions) || !isStringArray(types) || !isStringArray(names) || !isStringArray(buttons)) return null;
  return { forms, actions, types, names, buttons, titleWords };
}

/**
 * One row, as the matcher needs it, or null.
 *
 * A row that does not carry a usable fingerprint is skipped rather than allowed
 * to reach the matcher: a template with no fields would compare as "not
 * comparable", which is silence dressed as an answer.
 */
export function templateFromRow(row: unknown): KnownTemplate | null {
  const raw = row as Record<string, unknown> | null;
  if (!raw) return null;
  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  const brand = typeof raw.brand === 'string' ? raw.brand.trim() : '';
  const source = typeof raw.source === 'string' ? raw.source : '';
  const domains = raw.official_domains;
  if (!id || !brand || !source || !isStringArray(domains) || domains.length === 0) return null;

  const fingerprint = readFingerprint(raw.fingerprint);
  if (!fingerprint) return null;

  const kind = raw.kind === 'login' ? 'login' : 'home';
  const capturedAt = typeof raw.captured_at === 'string' ? raw.captured_at.slice(0, 10) : '';

  return {
    id,
    brand,
    officialDomains: domains.map((domain) => domain.toLowerCase()),
    kind,
    source,
    capturedAt,
    fingerprint,
  };
}

/**
 * The templates the engine should use, from the table when it answers.
 *
 * Read once every five minutes rather than on every scan: the list changes when
 * someone captures a page, not between two checks of the same link.
 */
export async function loadBrandTemplates(
  store: TemplateStore,
  options: { now?: number; force?: boolean } = {},
): Promise<LoadedTemplates> {
  const now = options.now ?? Date.now();
  if (!options.force && cache && now - cache.at < CACHE_TTL_MS) return cache.value;

  const settle = (value: LoadedTemplates): LoadedTemplates => {
    cache = { at: now, value };
    return value;
  };

  const fromCode = (reason: string): LoadedTemplates =>
    settle({ templates: BRAND_TEMPLATES, source: 'code', reason });

  try {
    const { data, error } = await store
      .from('brand_templates')
      .select('id,brand,kind,official_domains,source,captured_at,fingerprint')
      .eq('active', true);

    if (error) return fromCode(`the table did not answer: ${error.message ?? 'unknown error'}`);
    const rows = Array.isArray(data) ? data : [];
    const templates = rows.map(templateFromRow).filter((template): template is KnownTemplate => template !== null);
    if (templates.length === 0) return fromCode(rows.length === 0 ? 'the table is empty' : 'no row carried a usable fingerprint');

    return settle({ templates, source: 'database' });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return fromCode(`the query failed: ${message}`);
  }
}
