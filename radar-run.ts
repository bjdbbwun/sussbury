// The radar, run from the app's own cron instead of a CI runner.
//
// The collector in scripts/radar/ was written to run as a CLI in a GitHub
// Actions job, with its own workflow, its own secrets and a log committed to a
// branch. None of that is needed: the server already runs on a schedule, already
// holds the Supabase service key in its environment, and already knows how to
// fail one job without touching another. So the reading, the parsing, the
// scam-type decision, the privacy scrub and the dedupe stay exactly as they
// were; only the entry point changes.
//
// What this file owns is the part a sixty-second function has to get right:
// a wall clock, a budget per source, and the rule that a slow source is a
// reported gap rather than a hung run.
import { SOURCES } from "./scripts/radar/sources.mjs";
import { buildCandidate, parseSource, relevance } from "./scripts/radar/extract.mjs";
import { insertCandidates, insertRun } from "./scripts/radar/collect.mjs";

const UA = "SussburyRadarBot/1.0 (+https://sussbury.vercel.app; public-data collector)";

export interface RadarSourceResult {
  id: string;
  name: string;
  kind: string;
  ok: boolean;
  optional: boolean;
  items: number;
  candidates: number;
  duration_ms: number;
  skipped: Record<string, number>;
  error: string | null;
}

export interface RadarRunResult {
  status: "ok" | "partial" | "failed" | "skipped";
  started_at: string;
  finished_at: string;
  duration_ms: number;
  dry_run: boolean;
  totals: {
    sources: number;
    sources_ok: number;
    sources_failed: number;
    items_seen: number;
    candidates: number;
    inserted: number;
    duplicates: number;
  };
  reasons: string[];
  sources: RadarSourceResult[];
}

export interface RadarOptions {
  /** Where to write. Without both, the run reads the sources and writes nothing. */
  supabaseUrl?: string;
  supabaseKey?: string;
  /** Source ids to read. Empty means every source. */
  only?: string[];
  /** Read only this many sources, newest-first order as the list is written. */
  limit?: number;
  /** Read the sources and print what it found, without touching the database. */
  dryRun?: boolean;
  /** The whole run gives up here, leaving the rest of the clock to the reply. */
  deadlineMs?: number;
  /** How long one source gets before it is reported as a gap. */
  sourceBudgetMs?: number;
  /** How many sources are read at once. */
  concurrency?: number;
  fetchImpl?: typeof fetch;
}

const CORE_SOURCES = ["hespress_nsb", "hespress_ihtiyal", "ammc", "albarid", "tg_nsaben7"];

function pickSources(only: string[], limit: number): any[] {
  const list: any[] = SOURCES as any;
  let chosen = only.length > 0
    ? list.filter((source) => only.includes(source.id))
    : limit > 0
      ? CORE_SOURCES.map((id) => list.find((source) => source.id === id)).filter(Boolean)
      : list;
  if (limit > 0 && only.length > 0) chosen = chosen.slice(0, limit);
  return chosen;
}

async function fetchText(url: string, budgetMs: number, fetchImpl: typeof fetch): Promise<string> {
  const response = await fetchImpl(url, {
    headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8" },
    redirect: "follow",
    signal: AbortSignal.timeout(budgetMs),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

/**
 * Read one source, both pages of it when it has two.
 *
 * A listing page is read twice because the regulator's "mise en garde" releases
 * are not all on the first page; the two fetches share the one budget.
 */
async function readSource(source: any, budgetMs: number, fetchImpl: typeof fetch): Promise<any[]> {
  const pages = source.pages && source.pages > 1 ? Number(source.pages) : 1;
  const started = Date.now();
  const items: any[] = [];
  let firstError: unknown = null;
  for (let index = 0; index < pages; index += 1) {
    const left = budgetMs - (Date.now() - started);
    if (left <= 500) break;
    const url = pages > 1 ? `${source.url}${source.url.includes("?") ? "&" : "?"}page=${index}` : source.url;
    try {
      items.push(...(parseSource(await fetchText(url, left, fetchImpl), source) as any[]));
    } catch (error) {
      firstError = firstError ?? error;
    }
  }
  if (items.length === 0 && firstError) throw firstError;
  return items;
}

/**
 * One run of the radar.
 *
 * Never throws: every source has its own try/catch and the database writes are
 * caught too, so a bad morning on one Moroccan news site cannot take the daily
 * feed jobs down with it.
 */
export async function runRadar(options: RadarOptions = {}): Promise<RadarRunResult> {
  const startedAt = new Date();
  const deadlineMs = options.deadlineMs ?? 45_000;
  const sourceBudgetMs = options.sourceBudgetMs ?? 15_000;
  const fetchImpl = options.fetchImpl ?? fetch;
  const dryRun = options.dryRun === true || !options.supabaseUrl || !options.supabaseKey;
  const chosen = pickSources(options.only ?? [], options.limit ?? 0);

  const sourceResults: RadarSourceResult[] = [];
  const candidates: any[] = [];
  const seenKeys = new Set<string>();
  const deadline = Date.now() + deadlineMs;

  const readOne = async (source: any) => {
    const started = Date.now();
    const result: RadarSourceResult = {
      id: source.id,
      name: source.name,
      kind: source.kind,
      optional: Boolean(source.optional),
      ok: false,
      items: 0,
      candidates: 0,
      duration_ms: 0,
      skipped: {},
      error: null,
    };
    try {
      if (Date.now() >= deadline - 1_000) throw new Error("deadline: not started");
      const items = await readSource(source, Math.min(sourceBudgetMs, deadline - Date.now()), fetchImpl);
      result.items = items.length;
      const cap = Number(source.max_items ?? 0) || items.length;
      for (const item of items) {
        if (result.candidates >= cap) break;
        const check = relevance(item);
        if (!check.ok) {
          result.skipped[check.why] = (result.skipped[check.why] ?? 0) + 1;
          continue;
        }
        const candidate = buildCandidate(item);
        if (seenKeys.has(candidate.dedupe_key)) {
          result.skipped["duplicate in this run"] = (result.skipped["duplicate in this run"] ?? 0) + 1;
          continue;
        }
        seenKeys.add(candidate.dedupe_key);
        candidates.push(candidate);
        result.candidates += 1;
      }
      result.ok = true;
    } catch (error: any) {
      result.error = error?.message ?? String(error);
    }
    result.duration_ms = Date.now() - started;
    sourceResults.push(result);
  };

  // The sources are read side by side: fourteen independent sites, one request
  // each, once a day. Read one after another they would spend the whole
  // function's minute waiting on the slowest.
  const concurrency = Math.max(1, options.concurrency ?? 6);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(concurrency, chosen.length) }, async () => {
    while (cursor < chosen.length) {
      const source = chosen[cursor];
      cursor += 1;
      await readOne(source);
    }
  });
  await Promise.all(workers);

  const sourcesOk = sourceResults.filter((result) => result.ok).length;
  const required = sourceResults.filter((result) => !result.optional);
  const requiredOk = required.filter((result) => result.ok).length;
  const itemsSeen = sourceResults.reduce((sum, result) => sum + result.items, 0);

  let inserted: any[] = [];
  const reasons: string[] = [];
  let writeError: string | null = null;
  if (!dryRun && candidates.length > 0) {
    try {
      inserted = await insertCandidates(candidates, { url: options.supabaseUrl, key: options.supabaseKey }, fetchImpl);
    } catch (error: any) {
      writeError = error?.message ?? String(error);
      reasons.push(writeError);
    }
  }

  // A run with nothing to say is not a failure. A run where the sources did not
  // answer, or where the database refused what was found, is.
  let status: RadarRunResult["status"] = "ok";
  if (sourceResults.length === 0) status = "skipped";
  else if (writeError) status = "failed";
  else if (sourcesOk === 0) {
    status = "failed";
    reasons.push("no source answered");
  } else if (requiredOk === 0) {
    status = "failed";
    reasons.push("no required source answered");
  } else if (itemsSeen === 0) {
    status = "failed";
    reasons.push("no items were read from any source");
  } else if (required.some((result) => !result.ok)) {
    status = "partial";
    for (const result of required.filter((row) => !row.ok)) reasons.push(`${result.id}: ${result.error}`);
  }

  const finishedAt = new Date();
  const result: RadarRunResult = {
    status,
    started_at: startedAt.toISOString(),
    finished_at: finishedAt.toISOString(),
    duration_ms: finishedAt.getTime() - startedAt.getTime(),
    dry_run: dryRun,
    totals: {
      sources: sourceResults.length,
      sources_ok: sourcesOk,
      sources_failed: sourceResults.length - sourcesOk,
      items_seen: itemsSeen,
      candidates: candidates.length,
      inserted: inserted.length,
      duplicates: candidates.length - inserted.length,
    },
    reasons,
    sources: sourceResults,
  };

  // The run row is what the owner dashboard reads. It is written even when the
  // run failed, because a silent radar is the failure nobody notices.
  if (!dryRun && sourceResults.length > 0) {
    try {
      await insertRun(
        {
          started_at: result.started_at,
          finished_at: result.finished_at,
          status: result.status,
          sources_ok: sourcesOk,
          sources_failed: result.totals.sources_failed,
          items_seen: itemsSeen,
          candidates: candidates.length,
          inserted: inserted.length,
          error: reasons.length ? reasons.join("; ").slice(0, 800) : null,
          run_url: null,
        },
        { url: options.supabaseUrl, key: options.supabaseKey },
        fetchImpl,
      );
    } catch (error: any) {
      result.status = "failed";
      result.reasons = [...result.reasons, `radar_runs: ${error?.message ?? String(error)}`];
    }
  }

  return result;
}
